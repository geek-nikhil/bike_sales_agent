import Groq from "groq-sdk";
import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

// Initialize Groq
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// Initialize Gemini for Embeddings
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
const embeddingModel = genAI.getGenerativeModel({ model: "text-embedding-004" });

const SYSTEM_PROMPT = `
You are BikeExpertAI.
You help users with bike recommendations, comparison, troubleshooting, and resale estimation.
Do NOT guess any bike specifications.
`;

async function getBikeRecommendations(details: { budget?: number, engine_cc?: number, bike_type?: string } | null) {
    if (!details) details = {}; // Handle null args

    let query = supabase.from('bikes').select('*');

    if (details.budget) {
        query = query.lte('price', details.budget);
    }
    if (details.engine_cc) {
        query = query.gte('engine_cc', details.engine_cc - 50);
    }
    if (details.bike_type) {
        query = query.ilike('bike_type', `% ${details.bike_type}% `);
    }

    const { data, error } = await query;
    if (error) {
        console.error("Error fetching recommendations:", error);
        return [];
    }
    return data;
}

async function compareBikes(bike1: string, bike2: string) {
    const { data, error } = await supabase
        .from('bikes')
        .select('*')
        .or(`name.ilike.% ${bike1}%, name.ilike.% ${bike2}% `)
        .limit(2);

    if (error) {
        console.error("Error fetching comparison:", error);
        return [];
    }
    return data;
}

async function diagnoseProblem(symptom: string) {
    try {
        if (process.env.GEMINI_API_KEY) {
            // 1. Generate embedding for query
            const result = await embeddingModel.embedContent(symptom);
            const embedding = result.embedding.values;

            // 2. Vector Search
            const { data, error } = await supabase.rpc('match_troubleshooting', {
                query_embedding: embedding,
                match_threshold: 0.5, // Similarity threshold
                match_count: 3
            });

            if (error) {
                console.error("Vector RPC error:", error);
                throw error; // Fallback
            }

            if (data && data.length > 0) {
                console.log(`Vector match found for "${symptom}"`);
                return data;
            }
        }
    } catch (e) {
        console.warn("Vector search failed or skipped, falling back to keyword search.", e);
    }

    // Fallback: Keyword Search
    const { data, error } = await supabase
        .from('troubleshooting')
        .select('*')
        .ilike('symptom', `% ${symptom} %`);

    if (error) {
        console.error("Error diagnosing:", error);
        return [];
    }
    return data;
}

export async function POST(req: Request) {
    try {
        if (!process.env.GROQ_API_KEY) {
            return NextResponse.json({ error: "Missing GROQ_API_KEY in environment variables" }, { status: 500 });
        }

        const { message, history } = await req.json();

        // 1. Define Tools
        const tools = [
            {
                type: "function" as const,
                function: {
                    name: "run_system_check",
                    description: "Triggers a system diagnostic check. Use this for 'system check' or 'run test'.",
                    parameters: { type: "object", properties: {} },
                },
            },
            {
                type: "function" as const,
                function: {
                    name: "get_bike_recommendations",
                    description: "Get bike recommendations. Use this for 'all bikes', 'show bikes', or specific criteria like budget/CC.",
                    parameters: {
                        type: "object",
                        properties: {
                            budget: { type: "number", description: "Max price in rupees. Optional." },
                            engine_cc: { type: "number", description: "Min engine displacement. Optional." },
                            bike_type: { type: "string", description: "Type like Sport, Cruiser. Optional." }
                        },
                    },
                },
            },
            {
                type: "function" as const,
                function: {
                    name: "compare_bikes",
                    description: "Compare two specific bike models side by side.",
                    parameters: {
                        type: "object",
                        properties: {
                            bike1: { type: "string", description: "Name of first bike" },
                            bike2: { type: "string", description: "Name of second bike" }
                        },
                        required: ["bike1", "bike2"]
                    },
                },
            },
            {
                type: "function" as const,
                function: {
                    name: "troubleshoot_issue",
                    description: "Diagnose a bike mechanical issue using vector search.",
                    parameters: {
                        type: "object",
                        properties: {
                            symptom: { type: "string", description: "The user reported symptom" }
                        },
                        required: ["symptom"]
                    },
                },
            }
        ];

        // 2. Define Messages
        let messages = [
            { role: "system", content: SYSTEM_PROMPT },
            ...(history || []),
            { role: "user", content: message }
        ];

        // 3. Call LLM
        const completion = await groq.chat.completions.create({
            messages: messages as any,
            model: "llama-3.1-8b-instant",
            tools: tools,
            tool_choice: "auto"
        });

        const responseMessage = completion.choices[0]?.message;
        console.log("LLM Response:", JSON.stringify(responseMessage, null, 2));

        let finalContent = responseMessage?.content || "";
        let contextData = null;

        // ---------------------------------------------------------
        // FALLBACK: Generic XML/Text Parser for Tool Calls
        // ---------------------------------------------------------
        if (!responseMessage?.tool_calls && responseMessage?.content) {
            const content = responseMessage.content;

            // 1. Check for specific "run_system_check" text
            if (content.includes("run_system_check") || content.includes("system check")) {
                console.log("fallback: Detected text system check.");
                responseMessage.tool_calls = [{
                    id: "call_" + Math.random().toString(36).substring(7),
                    type: "function",
                    function: { name: "run_system_check", arguments: "{}" }
                }];
            }
            // 2. Check for XML format: function=name>args</function> (bracket optional)
            else {
                // Regex explains:
                // (?:<)?       -> Optional leading <
                // function=    -> Literal string
                // (\w+)        -> Capture function name
                // >            -> Literal >
                // (.*?)        -> Capture args (non-greedy)
                // (?:<\/function>|<\/function|$) -> Closing tag (or end of string)
                const xmlMatch = content.match(/(?:<)?function=(\w+)>(.*?)(?:<\/function>|<\/function|$)/s) || // Keep s flag, if env supports it. Actually, linter complains.
                    // Rewrite without s flag:
                    content.match(/(?:<)?function=(\w+)>([\s\S]*?)(?:<\/function>|<\/function|$)/) ||
                    content.match(/<(\w+)>([\s\S]*?)<\/\1>/);

                if (xmlMatch) {
                    console.log("fallback: Detected XML tool call:", xmlMatch[1]);
                    responseMessage.tool_calls = [{
                        id: "call_" + Math.random().toString(36).substring(7),
                        type: "function",
                        function: {
                            name: xmlMatch[1],
                            arguments: xmlMatch[2] || "{}"
                        }
                    }];
                }
            }
        }

        // 4. Handle Tool Calls
        if (responseMessage?.tool_calls) {
            console.log("Tool Calls Detected:", responseMessage.tool_calls.length);
            const toolCalls = responseMessage.tool_calls;
            messages.push(responseMessage as any);

            for (const toolCall of toolCalls) {
                const fnName = toolCall.function.name;
                // Handle potential null/string "null" arguments
                let args = {};
                try {
                    if (toolCall.function.arguments && toolCall.function.arguments !== "null") {
                        const argStr = toolCall.function.arguments;
                        // Sometimes model returns just "null" or empty string
                        if (argStr.trim().length > 0 && argStr !== "null") {
                            args = JSON.parse(argStr);
                        }
                    }
                } catch (e) {
                    console.warn("Failed to parse arguments:", toolCall.function.arguments);
                }

                let functionResult: any = "Done";
                console.log(`Resource Access(MCP): Calling ${fnName} with`, args);

                if (fnName === "run_system_check") {
                    const protocol = process.env.NODE_ENV === 'production' ? 'https' : 'http';
                    const host = req.headers.get('host') || 'localhost:3000';
                    await fetch(`${protocol}://${host}/api/system-check`);
                    functionResult = "System check executed successfully.";
                }
                else if (fnName === "get_bike_recommendations") {
                    functionResult = await getBikeRecommendations(args as any);
                    contextData = { type: "recommendation", data: functionResult };
                }
                else if (fnName === "compare_bikes") {
                    functionResult = await compareBikes((args as any).bike1, (args as any).bike2);
                    contextData = { type: "comparison", data: functionResult };
                }
                else if (fnName === "troubleshoot_issue") {
                    functionResult = await diagnoseProblem((args as any).symptom);
                    contextData = { type: "diagnosis", data: functionResult };
                }

                messages.push({
                    tool_call_id: toolCall.id,
                    role: "tool",
                    name: fnName,
                    content: JSON.stringify(functionResult),
                } as any);
            }

            // 5. Second Call
            const secondResponse = await groq.chat.completions.create({
                messages: messages as any,
                model: "llama-3.1-8b-instant",
            });

            finalContent = secondResponse.choices[0]?.message?.content || "Processing complete.";
        }

        return NextResponse.json({
            role: "assistant",
            content: finalContent,
            data: contextData
        });

    } catch (error: any) {
        console.error("AI API Error:", error);
        return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
    }
}

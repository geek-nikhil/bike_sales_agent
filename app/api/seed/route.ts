import { supabase } from "@/lib/supabase";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";

// Initialize Gemini for Embeddings Only
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
const model = genAI.getGenerativeModel({ model: "text-embedding-004" });

export async function GET() {
    try {
        if (!process.env.GEMINI_API_KEY) {
            return NextResponse.json({ error: "Missing GEMINI_API_KEY" }, { status: 500 });
        }

        // 1. Fetch troubleshooting data
        const { data: items, error } = await supabase.from('troubleshooting').select('*');

        if (error) throw error;
        if (!items) return NextResponse.json({ message: "No items found" });

        let updatedCount = 0;

        // 2. Generate and update embeddings
        for (const item of items) {
            // Combine fields to create a rich context for embedding
            const textToEmbed = `Symptom: ${item.symptom}. Causes: ${item.causes.join(", ")}. Solutions: ${item.solutions.join(", ")}`;

            const result = await model.embedContent(textToEmbed);
            const embedding = result.embedding.values;

            // 3. Store back in DB
            const { error: updateError } = await supabase
                .from('troubleshooting')
                .update({ embedding })
                .eq('id', item.id);

            if (updateError) {
                console.error(`Failed to update item ${item.id}:`, updateError);
            } else {
                // Verify the update
                const { data: verifyData } = await supabase
                    .from('troubleshooting')
                    .select('embedding')
                    .eq('id', item.id)
                    .single();

                if (!verifyData?.embedding) {
                    console.error(`Update silently failed for item ${item.id}. Check RLS policies.`);
                } else {
                    updatedCount++;
                }
            }
        }

        return NextResponse.json({
            success: true,
            message: `Generated and verified embeddings for ${updatedCount} items.`
        });

    } catch (error: any) {
        console.error("Seeding Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

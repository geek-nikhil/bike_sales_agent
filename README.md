# Bike Recommendation & Troubleshooting AI Agent

A full-stack vertical AI agent built with **Next.js 14**, **Supabase**, and **Groq (Llama 3.1)**. This agent helps users buy bikes, compare models, and troubleshoot technical issues interactively using **Semantic Vector Search**.

## 🚀 Features

-   **Smart Recommendations**: Suggests bikes based on budget, engine capacity, and type.
-   **Model Comparison**: Compares specs of two different bikes side-by-side.
-   **Troubleshooting Assistant**: Diagnoses common bike issues using **Vector Search** (understand meanings like "shaky" → "vibrations").
-   **Context Awareness**: Remembers previous conversation turns for a natural dialogue flow.
-   **RAG (Retrieval-Augmented Generation)**: Uses Supabase to fetch real-time structured data and feeds it to the AI context.
-   **Fast AI Inference**: Powered by Groq's LPU implementation of Llama 3.1 for near-instant responses.

## 🛠️ Tech Stack

-   **Frontend**: Next.js (App Router), React, Tailwind CSS.
-   **Backend**: Next.js API Routes.
-   **Database**: Supabase (PostgreSQL) + `pgvector` for vector similarity search.
-   **Chat Model**: Groq `llama-3.1-8b-instant`.
-   **Embedding Model**: Google `text-embedding-004` (via Gemini API).

## 🔄 System Flow

1.  **User Input**: User types a query (e.g., "My bike feels really shaky at high speeds") in the Chat UI.
2.  **Context & Intent**: The frontend sends the message + **conversation history** to the backend (`app/api/ai/route.ts`).
3.  **Data Retrieval (Hybrid RAG)**:
    -   *Structured Queries*: Checks for specific bike properties (price, brand) for recommendations.
    -   *Vector Search*: For troubleshooting, it converts the user's query into a vector embedding (using Gemini) and searches the `troubleshooting` in Supabase for semantically similar issues (using `pgvector`).
4.  **Context Construction**: The retrieved data (e.g., "Causes of High Speed Vibrations") is combined with a strict system prompt and the chat history.
5.  **AI Generation**: The prompt + context + user message is sent to **Groq (Llama 3.1)**.
6.  **Response**: The AI generates a helpful, grounded response which is displayed to the user.

## ⚡ Setup Instructions

### 1. Clone & Install
```bash
git clone <your-repo-url>
cd bike_sales_agent
npm install
```

### 2. Environment Variables
Create a `.env.local` file in the root directory:
```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
GROQ_API_KEY=your_groq_api_key
GEMINI_API_KEY=your_gemini_api_key
```

### 3. Database Setup (Supabase)
Go to your Supabase SQL Editor and run the contents of `supabase/schema.sql`. This will:
-   Create tables (`bikes`, `troubleshooting`).
-   Enable `vector` extension.
-   Create embedding columns and matching functions.
-   Seed initial data.

### 4. Seed Embeddings
Run the app (`npm run dev`) and visit this URL once to generate vectors for the troubleshooting data:
```
http://localhost:3000/api/seed
```
*You should see `{"success":true,"message":"Generated embeddings for X items."}`*

### 5. Run Locally
```bash
npm run dev
```
Visit `http://localhost:3000` to interact with the agent.

## 📂 Project Structure
-   `app/components/Chat.tsx`: Chat interface with history management.
-   `app/api/ai/route.ts`: Core logic handling RAG, Vector Search, and LLM orchestration.
-   `app/api/seed/route.ts`: Utility to generate embeddings for database items.
-   `lib/supabase.ts`: Database client configuration.

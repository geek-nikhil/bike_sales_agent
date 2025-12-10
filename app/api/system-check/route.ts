import { NextResponse } from "next/server";

export async function GET() {
    console.log("\n\n");
    console.log("==================================================");
    console.log("🚀  SYSTEM CHECK TRIGGERED: API WAS HIT SUCCESSFULLY  🚀");
    console.log("==================================================");
    console.log("\n\n");

    return NextResponse.json({ message: "System check logged to server console." });
}

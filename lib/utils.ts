export function extractNumber(text: string, keyword: string): number | null {
  const regex = new RegExp(keyword + ".*?(\\d+)", 'i');
  const match = text.match(regex);
  return match ? parseInt(match[1]) : null;
}

export function extractBikeType(text: string): string | null {
  const types = ['Sport', 'Cruiser', 'Commuter', 'Scooter', 'Adventure', 'Street'];
  for (const type of types) {
    if (text.toLowerCase().includes(type.toLowerCase())) {
      return type;
    }
  }
  return null;
}

export function extractComparisonBikes(text: string): { bike1: string, bike2: string } | null {
  // Simple heuristic: look for "compare X and Y"
  const compareRegex = /compare\s+(.*?)\s+(?:and|vs|with)\s+(.*)/i;
  const match = text.match(compareRegex);
  if (match) {
    return {
      bike1: match[1].trim(),
      bike2: match[2].trim()
    };
  }
  return null;
}

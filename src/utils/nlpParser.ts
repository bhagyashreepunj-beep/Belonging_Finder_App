/**
 * Intelligent Natural Language Parser for Personal Belongings
 * Extracts item name, storage location hierarchy, category, and tags
 * from colloquial spoken sentences in English, Hindi, and Hinglish.
 */

export interface ParsedMemory {
  name: string;
  category: string;
  locationPath: string;
  description: string;
  tags: string[];
}

export function parseNaturalSpeech(input: string): ParsedMemory {
  const text = input.trim();
  const lower = text.toLowerCase();

  // 1. Detect Category
  let category = 'Other Belongings';
  if (/passport|visa|paper|document|deed|registry|certificate|card|pan|aadhaar|license|rc|bill|receipt|रजिस्ट्री|कागजात|पासपोर्ट|प्रमाणपत्र/i.test(lower)) {
    category = 'Documents & Papers';
  } else if (/key|keys|chabi|chaabi|lock|चाबी|ताला/i.test(lower)) {
    category = 'Keys & Access Cards';
  } else if (/laptop|phone|charger|headphone|cable|watch|tablet|mobile|earbud|चार्ज|मोबाइल/i.test(lower)) {
    category = 'Electronics & Gadgets';
  } else if (/gold|silver|ring|necklace|jewel|diamond|chain|bangle|सोना|चांदी|अंगूठी|गहने/i.test(lower)) {
    category = 'Jewellery & Valuables';
  } else if (/shirt|coat|pant|jacket|dress|cloth|kurta|सूट|कपड़े/i.test(lower)) {
    category = 'Clothing & Accessories';
  } else if (/medicine|tablet|syrup|pills|ointment|दवा/i.test(lower)) {
    category = 'Medical & Healthcare';
  } else if (/tool|screwdriver|hammer|tape|drill|औजार/i.test(lower)) {
    category = 'Tools & Hardware';
  }

  // 2. Extract Location Hierarchy
  const locations: string[] = [];

  // Top level
  if (/office|cabin|desk at work|दफ्तर|ऑफिस/i.test(lower)) {
    locations.push('Office');
  } else if (/car|vehicle|glove compartment|गाड़ी|कार/i.test(lower)) {
    locations.push('Car / Vehicle');
  } else {
    locations.push('Home');
  }

  // Room level
  if (/bedroom|bed room|master bedroom|कमरा|बेडरूम/i.test(lower)) {
    locations.push('Master Bedroom');
  } else if (/study|study room|study desk|लाइब्रेरी/i.test(lower)) {
    locations.push('Study Room');
  } else if (/living|hall|drawing room|entrance|हॉल/i.test(lower)) {
    locations.push('Living Room');
  } else if (/kitchen|रसोई/i.test(lower)) {
    locations.push('Kitchen');
  }

  // Furniture / Container level
  if (/cupboard|wardrobe|closet|almari|almirah|godrej|अलमारी|गोदरेज/i.test(lower)) {
    locations.push('Godrej Cupboard');
  } else if (/drawer|drawers|draj|दराज/i.test(lower)) {
    if (/second|2nd|doosri|दूसरी/i.test(lower)) {
      locations.push('Second Drawer');
    } else if (/top|first|pehli|पहली/i.test(lower)) {
      locations.push('Top Drawer');
    } else {
      locations.push('Desk Drawer');
    }
  } else if (/shelf|shelves|अलमीरा/i.test(lower)) {
    locations.push('Cupboard Shelf');
  } else if (/box|folder|file|pouch|bowl|dabba|डिब्बा|फाइल/i.test(lower)) {
    if (/blue|नीली|नीला/i.test(lower)) {
      locations.push('Blue Folder');
    } else if (/red|लाल/i.test(lower)) {
      locations.push('Red Box');
    } else {
      locations.push('Storage Box');
    }
  } else if (/table|nightstand|मेज/i.test(lower)) {
    locations.push('Side Table');
  }

  // If no detailed location extracted, provide clean default
  if (locations.length === 1) {
    locations.push('Master Bedroom', 'Godrej Cupboard', 'Main Shelf');
  }

  const locationPath = locations.join(' → ');

  // 3. Extract Item Name
  let name = '';
  // Try regex patterns like "kept my [X] in", "put my [X] in", "stored my [X] in"
  const match = lower.match(/(?:kept|put|stored|keep|have|mera|meri|apni|mera|rakha|rakhi)\s+(?:my\s+|the\s+|apna\s+|apni\s+)?([a-z0-9\s]+?)\s+(?:in|inside|at|on|mein|me|pe|par|ke andar)/i);
  if (match && match[1]) {
    name = match[1].trim();
    // Capitalize words
    name = name.split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  } else {
    // Fallback: cleanup common filler words
    const cleaned = text
      .replace(/I have kept|I kept|I put|I stored|where did I put|मैंने रखा|रखा है|में रखा/gi, '')
      .trim();
    name = cleaned.length > 0 ? cleaned.slice(0, 45) : 'Personal Belonging';
  }

  // 4. Extract Tags
  const rawWords = lower.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/);
  const stopWords = new Set(['i', 'have', 'kept', 'my', 'the', 'in', 'inside', 'on', 'at', 'is', 'a', 'an', 'and', 'with', 'to', 'of', 'me', 'mein', 'par', 'pe']);
  const tags = rawWords.filter((w) => w.length > 2 && !stopWords.has(w)).slice(0, 6);

  return {
    name,
    category,
    locationPath,
    description: `Voice recorded context: "${text}"`,
    tags,
  };
}

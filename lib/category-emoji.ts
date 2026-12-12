// Emoji helpers for categories. The admin picks the emoji that represents a
// trade, and a new category that arrives without one gets the closest fitting
// picture instead of the neutral clipboard.
//
// `suggestCategoryEmoji` looks for the trade's own words ("pest", "solar",
// "welding") so a fitting emoji wins over a vague shared word in another
// category's keywords.

export const FALLBACK_CATEGORY_EMOJI = '📋'

// Emoji offered in the picker. Ordered so the everyday trades come first.
export const CATEGORY_EMOJI_CHOICES: string[] = [
  '🍞', '🍰', '🥘', '☕', '🍔', '🥛', '🍎', '🍅',
  '🔧', '🚰', '🚿', '🧰', '🪚', '🪵', '🛋️', '🧱', '🪟', '🚪', '🖌️', '🏗️',
  '⚡', '🔌', '🔋', '☀️', '💡', '🔦', '🔥', '⛏️', '🏭', '⚙️',
  '🧹', '🧽', '🪣', '🧼', '🧴', '🧺',
  '💇', '💈', '💅', '💄', '🕶️', '👗', '👞', '🧵', '💍', '👒',
  '🚗', '🏍️', '🚲', '🚐', '🚚', '🚕', '🛺', '🚜', '✈️', '🚢',
  '🏠', '🏢', '🏨', '🏗️', '🗝️', '🛏️',
  '🏥', '🩺', '🦷', '💊', '🩹', '👓', '🧬', '🐾', '🐕', '🐈', '🐔', '🐄',
  '🌾', '🌱', '🌳', '🌻', '🚜',
  '📚', '🎓', '📝', '🧑‍🏫', '💻', '📱', '🛰️', '🖨️', '📷', '🎨',
  '💰', '🏦', '💳', '🧾', '📊', '⚖️', '👔', '💼', '📦', '🏪',
  '🛡️', '🚨', '🚧', '🧯', '🔒', '🔑', '⚰️', '🤝', '👶',
  '🏋️', '⚽', '🏊', '🧘', '🎵', '🎤', '🎧', '🎮', '🎬', '🎉', '🏆',
  '🌐', '📋',
]

const TRADE_EMOJI: { emoji: string; words: string[] }[] = [
  { emoji: '🪚', words: ['carpentry', 'carpenter', 'woodwork', 'wood working', 'furniture', 'cabinet', 'joinery', 'joiner', 'upholstery'] },
  { emoji: '☀️', words: ['solar', 'solar panel', 'inverter', 'renewable energy', 'off grid'] },
  { emoji: '🐜', words: ['pest', 'pest control', 'fumigation', 'exterminator', 'termite', 'rodent', 'fumigator'] },
  { emoji: '🔥', words: ['welding', 'welder', 'fabrication', 'metal work', 'metalwork', 'steel'] },
  { emoji: '🚰', words: ['borehole', 'water pump', 'water tank', 'water treatment'] },
  { emoji: '🔌', words: ['electrical', 'electrician', 'wiring', 'electric fencing'] },
  { emoji: '🚿', words: ['plumbing', 'plumber', 'drainage', 'geyser'] },
  { emoji: '🧊', words: ['refrigeration', 'air conditioning', 'cold room', 'freezer', 'fridge'] },
  { emoji: '🧵', words: ['tailor', 'tailoring', 'sewing', 'embroidery', 'uniform'] },
  { emoji: '👞', words: ['shoe repair', 'cobbler', 'shoes'] },
  { emoji: '💇', words: ['hair', 'salon', 'barber', 'hairdresser', 'beauty', 'braids'] },
  { emoji: '🧴', words: ['cosmetics', 'skincare', 'spa', 'massage', 'nails', 'makeup'] },
  { emoji: '🏋️', words: ['gym', 'fitness', 'workout', 'personal trainer'] },
  { emoji: '🏊', words: ['swimming', 'pool'] },
  { emoji: '🩺', words: ['clinic', 'nurse', 'doctor', 'medical', 'dentist', 'pharmacy', 'physiotherapy'] },
  { emoji: '🐕', words: ['pet', 'veterinary', 'vet', 'dog', 'kennels', 'grooming'] },
  { emoji: '🌾', words: ['farm', 'farming', 'agriculture', 'agro', 'livestock', 'poultry', 'maize', 'horticulture'] },
  { emoji: '🌳', words: ['landscaping', 'garden', 'gardening', 'tree felling', 'nursery'] },
  { emoji: '🚚', words: ['transport', 'delivery', 'courier', 'logistics', 'removals', 'haulage'] },
  { emoji: '🚕', words: ['taxi', 'car hire', 'driving', 'driving school'] },
  { emoji: '🚗', words: ['mechanic', 'garage', 'auto', 'tyres', 'panel beating', 'car wash', 'spare parts'] },
  { emoji: '🏠', words: ['real estate', 'property', 'estate agent', 'letting', 'accommodation'] },
  { emoji: '🏨', words: ['hotel', 'lodge', 'guest house', 'lodging', 'bed and breakfast', 'airbnb'] },
  { emoji: '🍔', words: ['restaurant', 'catering', 'cafe', 'takeaway', 'fast food', 'kitchen', 'butchery', 'bakery'] },
  { emoji: '🍞', words: ['bread', 'baking', 'confectionery', 'pastry', 'cakes'] },
  { emoji: '🍺', words: ['bar', 'pub', 'brewery', 'bottle store', 'night club'] },
  { emoji: '🏥', words: ['hospital', 'health'] },
  { emoji: '📚', words: ['school', 'college', 'education', 'tutor', 'tutoring', 'training', 'creche', 'daycare'] },
  { emoji: '💻', words: ['it', 'web', 'software', 'computer', 'digital', 'programming', 'graphic design'] },
  { emoji: '📱', words: ['phone repair', 'electronics', 'cellphone', 'mobile repair'] },
  { emoji: '📷', words: ['photography', 'photographer', 'videography', 'photo', 'video'] },
  { emoji: '🎵', words: ['music', 'studio', 'recording', 'band', 'dj'] },
  { emoji: '🎬', words: ['entertainment', 'events', 'decor', 'party', 'wedding planner'] },
  { emoji: '🎨', words: ['artist', 'painting', 'signwriting', 'art', 'design'] },
  { emoji: '🖨️', words: ['printing', 'print', 'photocopy', 'branding'] },
  { emoji: '💰', words: ['finance', 'financial', 'loan', 'insurance', 'accounting', 'accountant', 'bookkeeping', 'investment', 'money'] },
  { emoji: '🏦', words: ['bank', 'microfinance', 'sacco'] },
  { emoji: '⚖️', words: ['legal', 'lawyer', 'attorney', 'law firm', 'notary'] },
  { emoji: '👔', words: ['professional', 'consulting', 'consultancy', 'human resources', 'recruitment'] },
  { emoji: '📦', words: ['wholesale', 'supplier', 'distributor', 'hardware', 'stationery'] },
  { emoji: '🛡️', words: ['security', 'guarding', 'alarm', 'cctv', 'surveillance'] },
  { emoji: '🧹', words: ['cleaning', 'cleaner', 'laundry', 'washing', 'housekeeping', 'fumigation'] },
  { emoji: '🪵', words: ['timber', 'sawmill', 'wood'] },
  { emoji: '🧱', words: ['construction', 'builder', 'building', 'bricklaying', 'civil works', 'roofing', 'plastering'] },
  { emoji: '🚧', words: ['routing', 'earth moving', 'plant hire', 'excavation'] },
  { emoji: '⚰️', words: ['funeral', 'mortuary', 'burial', 'coffin'] },
  { emoji: '🌐', words: ['translation', 'translator', 'interpretation'] },
  { emoji: '🤝', words: ['nonprofit', 'ngo', 'charity', 'community'] },
  { emoji: '👶', words: ['childcare', 'babysitting', 'nanny', 'preschool'] },
  { emoji: '🏢', words: ['coworking', 'office space', 'office'] },
  { emoji: '🚨', words: ['emergency', 'ambulance', 'rescue', 'fire'] },
  { emoji: '🏛️', words: ['government', 'municipal', 'council', 'police', 'public service'] },
  { emoji: '⛏️', words: ['mining', 'mine', 'quarry', 'minerals'] },
  { emoji: '🏭', words: ['manufacturing', 'factory', 'production', 'processing'] },
  { emoji: '💧', words: ['utilities', 'water'] },
  { emoji: '📋', words: ['other', 'general'] },
]

/** Normalized words of a category name, e.g. "Solar Installation" → ["solar", "installation"]. */
export function categoryWords(name: string): string[] {
  return String(name || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
}

/**
 * The emoji that best fits a trade name, from the trade words alone. Returns ''
 * when nothing fits, so the caller can fall back to the other matchers.
 */
export function suggestCategoryEmoji(name: string): string {
  const words = categoryWords(name)
  if (words.length === 0) return ''
  const padded = ` ${words.join(' ')} `

  // Exact trade phrase first, then the single trade words.
  for (const entry of TRADE_EMOJI) {
    for (const phrase of entry.words) {
      const phraseWords = phrase.split(' ')
      if (phraseWords.length > 1 && padded.includes(` ${phrase} `)) return entry.emoji
    }
  }
  for (const word of [...words].sort((a, b) => b.length - a.length)) {
    if (word.length < 3) continue
    const hit = TRADE_EMOJI.find(entry =>
      entry.words.some(phrase => phrase.split(' ').includes(word))
    )
    if (hit) return hit.emoji
  }
  return ''
}

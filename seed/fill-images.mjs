import fs from "node:fs";

const INPUT_FILE = "./pending-post-images.json";
const OUTPUT_FILE = "./pending-post-images-filled.json";

// Lấy key miễn phí tại https://www.pexels.com/api/
// Nếu để trống, script sẽ tự động fallback sang Wikimedia Commons (không cần key)
const PEXELS_API_KEY = process.env.PEXELS_API_KEY || "";

// 91 từ khóa tiếng Anh tương ứng với index 1 -> 91
const QUERIES = {
  1: "black leather bifold wallet",
  2: "motorcycle smart key fob keychain",
  3: "dark blue passport",
  4: "id card driver license",
  5: "navy blue leather wallet",
  6: "pastel pink women clutch wallet",
  7: "blue document folder resume",
  8: "navy blue insulated thermos bottle",
  9: "bank credit card",
  10: "dark brown men leather wallet",
  11: "student id card lanyard",
  12: "black leather document holder",
  13: "olive green leather card holder",
  14: "driver license card holder",
  15: "striped canvas pouch wallet",
  16: "samsung galaxy s24 ultra smartphone",
  17: "kindle e-reader cover",
  18: "black wireless earbuds charging case",
  19: "sports smartwatch orange strap",
  20: "black business laptop sleeve",
  21: "white digital stylus pen",
  22: "fujifilm mirrorless camera",
  23: "white magnetic power bank usb",
  24: "silver tablet bluetooth keyboard",
  25: "blue portable external ssd",
  26: "purple iphone smartphone",
  27: "gray ergonomic wireless mouse",
  28: "corgi dog red collar",
  29: "british shorthair gray cat",
  30: "brown toy poodle dog",
  31: "calico kitten cat",
  32: "cockatiel parrot yellow head",
  33: "white pomeranian dog",
  34: "gray tabby cat",
  35: "eyeglasses gray case",
  36: "cream shiba inu dog",
  37: "ragdoll cat blue eyes",
  38: "white poodle dog",
  39: "scooter key wooden keychain",
  40: "house keys blue key fob",
  41: "car key fob brown leather",
  42: "vespa scooter key",
  43: "mazda car key fob",
  44: "brass house keys cute keychain",
  45: "motorcycle key tag",
  46: "black rfid key card",
  47: "metal keychain small locker keys",
  48: "modern car key fob",
  49: "black laptop backpack",
  50: "minimalist white canvas tote bag",
  51: "gray tech pouch laptop charger",
  52: "beige crossbody sling bag",
  53: "olive green carry on suitcase",
  54: "badminton racket bag black",
  55: "brown leather women handbag",
  56: "navy backpack leather straps",
  57: "gray gym duffel bag",
  58: "black leather briefcase bag",
  59: "gray felt tablet sleeve",
  60: "plain silver band ring",
  61: "silver mechanical watch blue dial",
  62: "silver charm bracelet",
  63: "rose gold clover necklace",
  64: "white gold diamond stud earring",
  65: "university student id card",
  66: "black dial watch brown leather strap",
  67: "silver bangle bracelet",
  68: "plain rose gold ring",
  69: "matte black open face motorcycle helmet",
  70: "scientific calculator",
  71: "thin metal eyeglasses leather case",
  72: "green insulated tumbler cup straw",
  73: "wooden ukulele",
  74: "light blue denim jacket",
  75: "sandisk sd memory card",
  76: "navy folding umbrella wooden handle",
  77: "white blue running shoes",
  78: "brown leather notebook fountain pen",
  79: "red trekking poles hiking",
  80: "white macbook laptop charger cable",
  81: "white baseball cap swimming goggles",
  82: "insulated lunch box bento",
  83: "mini black camera tripod",
  84: "pickleball paddle carbon",
  85: "white vietnamese ao dai dress",
  86: "cat keychain card",
  87: "folding wooden chess set",
  88: "black stylus pen tablet",
  89: "vehicle registration document",
  90: "green leather laptop sleeve",
  91: "car key fob black leather",
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function searchPexels(query) {
  const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=1&orientation=landscape`;
  const res = await fetch(url, {
    headers: { Authorization: PEXELS_API_KEY },
  });
  if (!res.ok) throw new Error(`Pexels HTTP ${res.status}`);
  const data = await res.json();
  return data.photos?.[0]?.src?.large || "";
}

async function searchWikimedia(query) {
  const url =
    `https://commons.wikimedia.org/w/api.php?action=query&generator=search` +
    `&gsrnamespace=6&gsrsearch=${encodeURIComponent(query)}&gsrlimit=3` +
    `&prop=imageinfo&iiprop=url|mime&iiurlwidth=800&format=json&origin=*`;
  const res = await fetch(url, {
    headers: { "User-Agent": "FindBackDemoSeeder/1.0" },
  });
  if (!res.ok) throw new Error(`Wikimedia HTTP ${res.status}`);
  const data = await res.json();
  const pages = Object.values(data.query?.pages || {});
  const img = pages.find((p) => {
    const mime = p.imageinfo?.[0]?.mime || "";
    return mime.startsWith("image/jpeg") || mime.startsWith("image/png") || mime.startsWith("image/webp");
  });
  return img?.imageinfo?.[0]?.thumburl || img?.imageinfo?.[0]?.url || "";
}

async function main() {
  const posts = JSON.parse(fs.readFileSync(INPUT_FILE, "utf8"));
  const mode = PEXELS_API_KEY ? "Pexels" : "Wikimedia Commons";
  console.log(`Đang tìm ảnh cho ${posts.length} bài viết bằng ${mode}...`);

  for (const post of posts) {
    if (post.imageUrl) continue; // Bỏ qua nếu đã có ảnh
    const query = QUERIES[post.index] || post.title;

    try {
      const imgUrl = PEXELS_API_KEY
        ? await searchPexels(query)
        : await searchWikimedia(query);

      post.imageUrl = imgUrl;
      console.log(`[${post.index}/${posts.length}] ${imgUrl ? "OK" : "KHÔNG THẤY"} -> ${query}`);
    } catch (err) {
      console.error(`[${post.index}] Lỗi (${query}):`, err.message);
    }

    // Lưu tiến độ dần để không mất dữ liệu nếu gián đoạn
    fs.writeFileSync(OUTPUT_FILE, JSON.stringify(posts, null, 2), "utf8");
    await sleep(250);
  }

  console.log(`Hoàn tất! File đã lưu tại: ${OUTPUT_FILE}`);
}

main();
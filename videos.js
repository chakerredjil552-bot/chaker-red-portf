// The videos on the site, newest first. To add one:
//   1. put the file in videos/ (720x1280 H.264 + AAC, "-movflags +faststart") and a 540x960 cover in thumbs/
//   2. add an entry below (socialLikes = its real like count on social media, or 0); `id` is the video's own link: https://<site>/#<id>
//   ratio: "9:16" (vertical, the default) or "16:9" (horizontal); each format gets its own section and filter button
//   scenes (optional): where the short previews on the hero's ring start, in seconds; cut each one to
//   previews/<id>-<n>.mp4 and .jpg (see README). Without scenes the video still gets a card on the ring.
window.VIDEOS = [
  {
    id: "hazimi-lemon",
    title: "Al-Hazimi — the lemon and the pressure",
    tag: "Podcast clip edit · Yasser Al-Hazimi on Bedoon Waraq (بدون ورق) · Arabic kinetic titles, no music",
    duration: "0:16",
    ratio: "16:9", // made in 4:3; the file has black sides so it fills a 16:9 screen without stretching
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/hazimi-lemon.mp4",
    thumb: "thumbs/hazimi-lemon.jpg",
    scenes: [0.2, 2.6, 13],
  },
  {
    id: "hazimi-zero",
    title: "Al-Hazimi — how much is your zero?",
    tag: "Podcast clip edit · Yasser Al-Hazimi on Bedoon Waraq (بدون ورق) · Arabic kinetic titles, no music",
    duration: "0:26",
    ratio: "16:9", // made in 4:3; the file has black sides so it fills a 16:9 screen without stretching
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/hazimi-zero.mp4",
    thumb: "thumbs/hazimi-zero.jpg",
    scenes: [0.3, 12.2, 20.9],
  },
  {
    id: "hazimi-last-day",
    title: "Al-Hazimi — if today was your last day",
    tag: "Podcast clip edit · Yasser Al-Hazimi on Bedoon Waraq (بدون ورق) · Arabic kinetic titles, no music",
    duration: "0:20",
    ratio: "16:9", // made in 4:3; the file has black sides so it fills a 16:9 screen without stretching
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/hazimi-last-day.mp4",
    thumb: "thumbs/hazimi-last-day.jpg",
    scenes: [0.2, 12.8, 16.6],
  },
  {
    id: "hazimi-funerals",
    title: "Al-Hazimi — the funerals of tomorrow",
    tag: "Podcast clip edit · Yasser Al-Hazimi on Bedoon Waraq (بدون ورق) · Arabic kinetic titles, no music",
    duration: "0:15",
    ratio: "16:9", // made in 4:3; the file has black sides so it fills a 16:9 screen without stretching
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/hazimi-funerals.mp4",
    thumb: "thumbs/hazimi-funerals.jpg",
    scenes: [0.4, 2, 11],
  },
  {
    id: "hazimi-money",
    title: "Al-Hazimi — money reveals people",
    tag: "Podcast clip edit · Yasser Al-Hazimi on Bedoon Waraq (بدون ورق) · Arabic kinetic titles, no music",
    duration: "0:21",
    ratio: "16:9", // made in 4:3; the file has black sides so it fills a 16:9 screen without stretching
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/hazimi-money.mp4",
    thumb: "thumbs/hazimi-money.jpg",
    scenes: [0.2, 9.4, 16],
  },
  {
    id: "hazimi-rich",
    title: "Al-Hazimi — the truly rich",
    tag: "Podcast clip edit · Yasser Al-Hazimi on Bedoon Waraq (بدون ورق) · Arabic kinetic titles, no music",
    duration: "0:19",
    ratio: "16:9", // made in 4:3; the file has black sides so it fills a 16:9 screen without stretching
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/hazimi-rich.mp4",
    thumb: "thumbs/hazimi-rich.jpg",
    scenes: [0.2, 7.6, 15],
  },
  {
    id: "hazimi-immunity",
    title: "Al-Hazimi — your inner immunity",
    tag: "Podcast clip edit · Yasser Al-Hazimi on Bedoon Waraq (بدون ورق) · Arabic kinetic titles, no music",
    duration: "0:21",
    ratio: "16:9", // made in 4:3; the file has black sides so it fills a 16:9 screen without stretching
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/hazimi-immunity.mp4",
    thumb: "thumbs/hazimi-immunity.jpg",
    scenes: [0.2, 5.8, 17.8],
  },
  {
    id: "hazimi-full-moon",
    title: "Al-Hazimi — his full moon",
    tag: "Podcast clip edit · Yasser Al-Hazimi on Bedoon Waraq (بدون ورق) · Arabic kinetic titles, no music",
    duration: "0:18",
    ratio: "16:9", // made in 4:3; the file has black sides so it fills a 16:9 screen without stretching
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/hazimi-full-moon.mp4",
    thumb: "thumbs/hazimi-full-moon.jpg",
    scenes: [0.3, 8.4, 12.6],
  },
  {
    id: "hazimi-cup",
    title: "Al-Hazimi — rise and it gets small",
    tag: "Podcast clip edit · Yasser Al-Hazimi on Bedoon Waraq (بدون ورق) · Arabic kinetic titles, no music",
    duration: "0:15",
    ratio: "16:9", // made in 4:3; the file has black sides so it fills a 16:9 screen without stretching
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/hazimi-cup.mp4",
    thumb: "thumbs/hazimi-cup.jpg",
    scenes: [0.2, 3.4, 5.2],
  },
  {
    id: "hazimi-tests",
    title: "Al-Hazimi — a place of tests",
    tag: "Podcast clip edit · Yasser Al-Hazimi on Bedoon Waraq (بدون ورق) · Arabic kinetic titles, no music",
    duration: "0:19",
    ratio: "16:9", // made in 4:3; the file has black sides so it fills a 16:9 screen without stretching
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/hazimi-tests.mp4",
    thumb: "thumbs/hazimi-tests.jpg",
    scenes: [1.8, 4, 16],
  },
  {
    id: "jaber-crises",
    title: "Al-Jaber — crises break you or build you",
    tag: "Podcast clip edit · Dr. Khaled Al-Jaber on Bedoon Waraq (بدون ورق) · Arabic kinetic titles, no music",
    duration: "0:18",
    ratio: "16:9", // made in 4:3; the file has black sides so it fills a 16:9 screen without stretching
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/jaber-crises.mp4",
    thumb: "thumbs/jaber-crises.jpg",
    scenes: [0.2, 3.6, 8.8],
  },
  {
    id: "jaber-plant",
    title: "Al-Jaber — bend like the plant",
    tag: "Podcast clip edit · Dr. Khaled Al-Jaber on Bedoon Waraq (بدون ورق) · Arabic kinetic titles, no music",
    duration: "0:24",
    ratio: "16:9", // made in 4:3; the file has black sides so it fills a 16:9 screen without stretching
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/jaber-plant.mp4",
    thumb: "thumbs/jaber-plant.jpg",
    scenes: [0.2, 6.4, 20.2],
  },
  {
    id: "jaber-gentle",
    title: "Al-Jaber — be gentle with yourself",
    tag: "Podcast clip edit · Dr. Khaled Al-Jaber on Bedoon Waraq (بدون ورق) · Arabic kinetic titles, no music",
    duration: "0:20",
    ratio: "16:9", // made in 4:3; the file has black sides so it fills a 16:9 screen without stretching
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/jaber-gentle.mp4",
    thumb: "thumbs/jaber-gentle.jpg",
    scenes: [0.2, 8.6, 16.4],
  },
  {
    id: "jaber-five-stars",
    title: "Al-Jaber — five stars, still not happy",
    tag: "Podcast clip edit · Dr. Khaled Al-Jaber on Bedoon Waraq (بدون ورق) · Arabic kinetic titles, no music",
    duration: "0:25",
    ratio: "16:9", // made in 4:3; the file has black sides so it fills a 16:9 screen without stretching
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/jaber-five-stars.mp4",
    thumb: "thumbs/jaber-five-stars.jpg",
    scenes: [0.2, 9.8, 18.4],
  },
  {
    id: "jaber-mecca",
    title: "Al-Jaber — you are going to Mecca",
    tag: "Podcast clip edit · Dr. Khaled Al-Jaber on Bedoon Waraq (بدون ورق) · Arabic kinetic titles, no music",
    duration: "0:24",
    ratio: "16:9", // made in 4:3; the file has black sides so it fills a 16:9 screen without stretching
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/jaber-mecca.mp4",
    thumb: "thumbs/jaber-mecca.jpg",
    scenes: [0.2, 6.4, 18.6],
  },
  {
    id: "jaber-painkillers",
    title: "Al-Jaber — running from your problems",
    tag: "Podcast clip edit · Dr. Khaled Al-Jaber on Bedoon Waraq (بدون ورق) · Arabic kinetic titles, no music",
    duration: "0:19",
    ratio: "16:9", // made in 4:3; the file has black sides so it fills a 16:9 screen without stretching
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/jaber-painkillers.mp4",
    thumb: "thumbs/jaber-painkillers.jpg",
    scenes: [0.2, 5.4, 15.2],
  },
  {
    id: "jaber-fear",
    title: "Al-Jaber — fear is worse than the thing",
    tag: "Podcast clip edit · Dr. Khaled Al-Jaber on Bedoon Waraq (بدون ورق) · Arabic kinetic titles, no music",
    duration: "0:19",
    ratio: "16:9", // made in 4:3; the file has black sides so it fills a 16:9 screen without stretching
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/jaber-fear.mp4",
    thumb: "thumbs/jaber-fear.jpg",
    scenes: [0.3, 6, 15.6],
  },
  {
    id: "jaber-false-alarm",
    title: "Al-Jaber — a false alarm",
    tag: "Podcast clip edit · Dr. Khaled Al-Jaber on Bedoon Waraq (بدون ورق) · Arabic kinetic titles, no music",
    duration: "0:17",
    ratio: "16:9", // made in 4:3; the file has black sides so it fills a 16:9 screen without stretching
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/jaber-false-alarm.mp4",
    thumb: "thumbs/jaber-false-alarm.jpg",
    scenes: [0.3, 4.8, 14],
  },
  {
    id: "jaber-family",
    title: "Al-Jaber — your family first",
    tag: "Podcast clip edit · Dr. Khaled Al-Jaber on Bedoon Waraq (بدون ورق) · Arabic kinetic titles, no music",
    duration: "0:26",
    ratio: "16:9", // made in 4:3; the file has black sides so it fills a 16:9 screen without stretching
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/jaber-family.mp4",
    thumb: "thumbs/jaber-family.jpg",
    scenes: [0.3, 6.2, 18.6],
  },
  {
    id: "jaber-not-a-deal",
    title: "Al-Jaber — not a business deal",
    tag: "Podcast clip edit · Dr. Khaled Al-Jaber on Bedoon Waraq (بدون ورق) · Arabic kinetic titles, no music",
    duration: "0:22",
    ratio: "16:9", // made in 4:3; the file has black sides so it fills a 16:9 screen without stretching
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/jaber-not-a-deal.mp4",
    thumb: "thumbs/jaber-not-a-deal.jpg",
    scenes: [0.3, 11, 18.4],
  },
  {
    id: "camel-sunset-night",
    title: "Camel Sunset Night — from sunset to stars",
    tag: "Quran video · Al-An'am 15–16, word by word · 3D camel, campfire & evening sky made in Blender",
    duration: "0:27",
    ratio: "16:9",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/camel-sunset-night.mp4",
    thumb: "thumbs/camel-sunset-night.jpg",
    scenes: [6.8, 10.5, 19.6],
  },
  {
    id: "bmw-m4-edit",
    title: "BMW M4 — drop, flash, dance",
    tag: "Car edit after KOBI.PROD · Blender + EffectCraft at 120 fps · BMW M4 by vecarz (CC BY 4.0) · Dancer: Shigure Ui",
    duration: "0:13",
    ratio: "16:9",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/bmw-m4-edit.mp4",
    thumb: "thumbs/bmw-m4-edit.jpg",
    scenes: [3.4, 5.6, 8.8],
  },
  {
    id: "porsche-911-edit",
    title: "Porsche 911 — cold roads, hot edits",
    tag: "Car edit after teejay.artz · Blender + EffectCraft · 911 by Karol Miklas (CC BY-SA 4.0) · Map © OpenStreetMap",
    duration: "0:17",
    ratio: "16:9",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/porsche-911-edit.mp4?v=2",
    thumb: "thumbs/porsche-911-edit.jpg",
    scenes: [2.45, 7.0, 8.75],
  },
  {
    id: "sent-from-above-remake",
    title: "Sent From Above — a Minecraft love story",
    tag: "Animation remake · 3D characters, block worlds & kinetic typography in Blender, after JMANIMATIONS · Music: Zak Azoury",
    duration: "0:49",
    ratio: "16:9",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/sent-from-above-remake.mp4",
    thumb: "thumbs/sent-from-above-remake.jpg",
    scenes: [28.5, 36.3, 45.6],
  },
  {
    id: "ai-models-ad",
    title: "haroungoy — all your AI models on one chart",
    tag: "Trading app ad remake · 3D charts, glowing cursors & UI motion design, made in EffectCraft",
    duration: "0:40",
    ratio: "16:9",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/ai-models-ad.mp4",
    thumb: "thumbs/ai-models-ad.jpg",
    scenes: [4.2, 15.2, 30],
  },
  {
    id: "khoubai-edit",
    title: "Khoubai — take me to the road",
    tag: "Fan edit remake · Magazine covers, glitch cuts, kinetic typography & 3D camera moves at 60 fps",
    duration: "0:12",
    ratio: "16:9", // made in 4:3; the file has black sides so it fills a 16:9 screen without stretching
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/khoubai-edit.mp4",
    thumb: "thumbs/khoubai-edit.jpg",
    scenes: [2.8, 6.05, 1.0],
  },
  {
    id: "jon-jones-edit",
    title: "Jon Jones — the king of the UFC",
    tag: "Sports edit remake · Fire eyes, light wings, lightning & kinetic typography at 120 fps",
    duration: "0:46",
    ratio: "16:9",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/jon-jones-edit.mp4",
    thumb: "thumbs/jon-jones-edit.jpg",
    scenes: [13.35, 44.5, 36.95], // seconds where the hero's preview clips start: previews/jon-jones-edit-1.mp4 …
  },
  {
    id: "rifka-rifkus-ad",
    title: "Rifkus chips — an ad for Rifka",
    tag: "Ad remake · Frame-accurate rebuild at 120 fps, light leaks, whip spin & a falling Instagram post",
    duration: "0:16",
    ratio: "16:9",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/rifka-rifkus-ad.mp4?v=3",
    thumb: "thumbs/rifka-rifkus-ad.jpg",
    scenes: [2.5, 4.8, 6.0],
  },
  {
    id: "iris-out-remake",
    title: "IRIS OUT — motion graphics remake at 240 fps",
    tag: "Lyric motion graphics remake · Kinetic typography, liquid morph, neon glow & particles at 240 fps",
    duration: "0:21",
    ratio: "16:9",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/iris-out-remake.mp4",
    thumb: "thumbs/iris-out-remake.jpg",
    scenes: [2.6, 9.3, 12.6],
  },
  {
    id: "chaker-commissions-promo",
    title: "Chaker Red — my commissions are open",
    tag: "Self promo · Kinetic typography, liquid morph & mascot animation at 120 fps",
    duration: "0:23",
    ratio: "16:9",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/chaker-commissions-promo.mp4",
    thumb: "thumbs/chaker-commissions-promo.jpg",
    scenes: [1.5, 4.0, 13.4], // seconds where the hero's preview clips start: previews/chaker-commissions-promo-1.mp4 …
  },
  {
    id: "rdj-design-ad",
    title: "RDJ Design — see your project before it's built",
    tag: "Architecture ad · Kinetic typography, isometric 3D & real maquette footage",
    duration: "0:37",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/rdj-design-ad.mp4?v=2",
    thumb: "thumbs/rdj-design-ad.jpg?v=2",
    scenes: [2.9, 11.0, 28.6], // seconds where the hero's preview clips start: previews/rdj-design-ad-1.mp4 …
  },
  {
    id: "bushra-pastel-ad",
    title: "Bushra's School — learn languages, from primary to secondary",
    tag: "School ad · Kinetic typography, logo animation & frame-accurate rebuild",
    duration: "0:23",
    ratio: "16:9",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/bushra-pastel-ad.mp4?v=2",
    thumb: "thumbs/bushra-pastel-ad.jpg",
    scenes: [10.4, 14.75, 19.45], // seconds where the hero's preview clips start: previews/bushra-pastel-ad-1.mp4 …
  },
  {
    id: "yassir-ad",
    title: "Yassir — the night out, saved by a ride",
    tag: "App ad · UI motion design, 3D camera & map animation",
    duration: "0:23",
    ratio: "16:9",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/yassir-ad.mp4",
    thumb: "thumbs/yassir-ad.jpg",
    scenes: [4.3, 11.6, 16.5], // seconds where the hero's preview clips start: previews/yassir-ad-1.mp4 …
  },
  {
    id: "fool-me-remake",
    title: "Fool me once — a lyric edit rebuilt frame by frame",
    tag: "Motion design · 3D, kinetic typography & frame-accurate rebuild",
    duration: "0:30",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/fool-me-remake.mp4",
    thumb: "thumbs/fool-me-remake.jpg",
    scenes: [9.5, 14.6, 16.0], // seconds where the hero's preview clips start: previews/fool-me-remake-1.mp4 …
  },
  {
    id: "soummam-ad",
    title: "Soummam — every flavour, on the beat",
    tag: "Product ad · 3D liquid simulation, kinetic typography & motion design",
    duration: "0:26",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/soummam-ad.mp4",
    thumb: "thumbs/soummam-ad.jpg",
    scenes: [2.1, 17.3, 21.6], // seconds where the hero's preview clips start: previews/soummam-ad-1.mp4 …
  },
  {
    id: "bluefin-oil-painting",
    title: "Bluefin — a tuna breaks out of the storm",
    tag: "Short film · Procedural oil painting, particles & kinetic typography",
    duration: "0:16",
    ratio: "16:9",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/bluefin-oil-painting.mp4",
    thumb: "thumbs/bluefin-oil-painting.jpg",
    scenes: [3.7, 5.6, 7.9], // seconds where the hero's preview clips start: previews/bluefin-oil-painting-1.mp4 …
  },
  {
    id: "bushra-school-awareness",
    title: "وين راهم ولادنا؟ — school awareness reel",
    tag: "Awareness film · Arabic kinetic typography & motion design",
    duration: "0:43",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/bushra-school-awareness.mp4?v=4",
    thumb: "thumbs/bushra-school-awareness.jpg?v=4",
    scenes: [4.6, 9.6, 33.4], // seconds where the hero's preview clips start: previews/bushra-school-awareness-1.mp4 …
  },
  {
    id: "emir-abdelkader",
    title: "Emir Abdelkader — the man France fought",
    tag: "Documentary short · Kinetic typography & archival motion",
    duration: "1:30",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/emir-abdelkader.mp4",
    thumb: "thumbs/emir-abdelkader.jpg",
    scenes: [17.5, 28, 67.5], // seconds where the hero's preview clips start: previews/emir-abdelkader-1.mp4 …
  },
  {
    id: "porsche-gt2rs-reel",
    title: "Porsche 911 GT2 RS — sunlit detail reel",
    tag: "Reel · 3D car film & sound design",
    duration: "0:13",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/porsche-gt2rs-reel.mp4?v=4",
    thumb: "thumbs/porsche-gt2rs-reel.jpg?v=3",
    scenes: [2.4, 3.9, 11.0], // seconds where the hero's preview clips start: previews/porsche-gt2rs-reel-1.mp4 …
  },
  {
    id: "favorite-boy-lyric-reel",
    title: "Favorite Boy — typed-letter lyric reel",
    tag: "Reel · 3D kinetic typography & sound design",
    duration: "0:33",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/favorite-boy-lyric-reel.mp4",
    thumb: "thumbs/favorite-boy-lyric-reel.jpg",
    scenes: [6.0, 20.9, 25.6], // seconds where the hero's preview clips start: previews/favorite-boy-lyric-reel-1.mp4 …
  },
  {
    id: "mohtal-ad",
    title: "شكون المحتال؟ — imposter game app ad",
    tag: "Ad · Motion design & kinetic captions",
    duration: "0:26",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/mohtal-ad.mp4",
    thumb: "thumbs/mohtal-ad.jpg",
    scenes: [5.9, 8.6, 13.4], // seconds where the hero's preview clips start: previews/mohtal-ad-1.mp4 …
  },
  {
    id: "texture-words",
    title: "TEXTURE — words you can feel",
    tag: "Loop · Kinetic typography & sound design",
    ratio: "16:9",
    duration: "0:26",
    socialLikes: 587, // real likes this video got on social media; site likes add on top
    file: "videos/texture-words.mp4",
    thumb: "thumbs/texture-words.jpg",
    scenes: [5.7, 13.7, 17.4], // seconds where the hero's preview clips start: previews/texture-words-1.mp4 …
  },
  {
    id: "rdj-maquette-reel",
    title: "RDJ PUB Design — maquette Reel ad",
    tag: "Ad · Motion design & real footage",
    duration: "0:43",
    socialLikes: 2354, // real likes this video got on social media; site likes add on top
    file: "videos/rdj-maquette-reel.mp4",
    thumb: "thumbs/rdj-maquette-reel.jpg",
    scenes: [3.8, 27.0, 38.4], // seconds where the hero's preview clips start: previews/rdj-maquette-reel-1.mp4 …
  },
  {
    id: "blank-short-film",
    title: "BLANK — a short film",
    tag: "Short film · Code-generated 3D & animation",
    duration: "0:30",
    socialLikes: 650, // real likes this video got on social media; site likes add on top
    file: "videos/blank-short-film.mp4",
    thumb: "thumbs/blank-short-film.jpg",
    scenes: [9.0, 15.0, 19.0], // seconds where the hero's preview clips start: previews/blank-short-film-1.mp4 …
  },
  {
    id: "claude-code-self-ad",
    title: "Claude Code — made its own ad",
    tag: "Reel · Code-generated anime edit",
    duration: "0:39",
    socialLikes: 877, // real likes this video got on social media; site likes add on top
    file: "videos/claude-code-self-ad.mp4?v=3",
    thumb: "thumbs/claude-code-self-ad.jpg",
    scenes: [6.9, 12.4, 23.0], // seconds where the hero's preview clips start: previews/claude-code-self-ad-1.mp4 …
  },
  {
    id: "bushra-school-timetable",
    title: "Bushra's School — weekly timetable promo",
    tag: "Promo · Motion design",
    duration: "0:32",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/bushra-school-timetable.mp4",
    thumb: "thumbs/bushra-school-timetable.jpg",
  },
  {
    id: "wasfati-ad",
    title: "Wasfati — وصفتي · app launch ad",
    tag: "Ad · Motion design",
    ratio: "16:9",
    duration: "0:38",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/wasfati-ad.mp4",
    thumb: "thumbs/wasfati-ad.jpg",
    scenes: [3.2, 7.9, 34.5], // seconds where the hero's preview clips start: previews/wasfati-ad-1.mp4 …
  },
  {
    id: "golden-angle-film",
    title: "137.5° — the golden angle",
    tag: "Explainer · Motion graphics",
    ratio: "16:9",
    duration: "1:30",
    socialLikes: 160, // real likes this video got on social media; site likes add on top
    file: "videos/golden-angle-film.mp4",
    thumb: "thumbs/golden-angle-film.jpg",
    scenes: [7.5, 22.5, 52.9], // seconds where the hero's preview clips start: previews/golden-angle-film-1.mp4 …
  },
  {
    id: "pi-motion-film",
    title: "π — a motion film",
    tag: "Explainer · Motion graphics",
    ratio: "16:9",
    duration: "1:30",
    socialLikes: 160, // real likes this video got on social media; site likes add on top
    file: "videos/pi-motion-film.mp4",
    thumb: "thumbs/pi-motion-film.jpg",
    scenes: [22.5, 30, 75], // seconds where the hero's preview clips start: previews/pi-motion-film-1.mp4 …
  },
  {
    id: "bushra-school-channel",
    title: "Bushra's School — join our Instagram channel",
    tag: "Reel · Motion design",
    duration: "0:40",
    socialLikes: 0, // real likes this video got on social media; site likes add on top
    file: "videos/bushra-school-channel.mp4",
    thumb: "thumbs/bushra-school-channel.jpg",
    scenes: [3.3, 13.2, 23], // seconds where the hero's preview clips start: previews/bushra-school-channel-1.mp4 …
  },
  {
    id: "tina-beauty-ad",
    title: "Tîna Beauty — Reel ad",
    tag: "Ad · Motion design",
    duration: "1:09",
    socialLikes: 526, // real likes this video got on social media; site likes add on top
    file: "videos/tina-beauty-ad.mp4",
    thumb: "thumbs/tina-beauty-ad.jpg",
    scenes: [5.7, 22.9, 51.6], // seconds where the hero's preview clips start: previews/tina-beauty-ad-1.mp4 …
  },
  {
    id: "duo-chocolate",
    title: "DUO Chocolate — animated ad",
    tag: "Ad · Character animation + AI (Higgsfield)",
    duration: "0:20",
    socialLikes: 210, // real likes this video got on social media; site likes add on top
    file: "videos/duo-chocolate.mp4?v=2",
    thumb: "thumbs/duo-chocolate.jpg",
    scenes: [3.4, 8.6, 13], // seconds where the hero's preview clips start: previews/duo-chocolate-1.mp4 …
  },
  {
    id: "bushra-school-website",
    title: "Bushra's School — website promo",
    tag: "Promo · Motion design",
    duration: "0:50",
    socialLikes: 890, // real likes this video got on social media; site likes add on top
    file: "videos/bushra-school-website.mp4",
    thumb: "thumbs/bushra-school-website.jpg",
    scenes: [1, 13, 30.6], // seconds where the hero's preview clips start: previews/bushra-school-website-1.mp4 …
  },
  {
    id: "bushra-school-ad",
    title: "Bushra's School — enrolment ad",
    tag: "Ad · Motion design",
    duration: "1:15",
    socialLikes: 1500, // real likes this video got on social media; site likes add on top
    file: "videos/bushra-school-ad.mp4",
    thumb: "thumbs/bushra-school-ad.jpg",
    scenes: [6, 24.5, 37.2], // seconds where the hero's preview clips start: previews/bushra-school-ad-1.mp4 …
  },
];

// Contact shown in the header and footer. Leave a value empty ("") to hide it.
window.CONTACT = {
  email: "chakerredjil552@gmail.com",
  whatsapp: "213559709603", // international format, digits only
};

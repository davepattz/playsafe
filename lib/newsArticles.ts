export interface NewsArticle {
  slug: string;
  disqusIdentifier: string;
  title: string;
  publishedAt: string;
  imageUrl: string;
  imageAlt: string;
  openingSentence: string;
  sections: Array<{
    heading?: string;
    body: string;
    youtubeUrl?: string;
    playStyles?: string[];
    storeUrl?: string;
  }>;
}

export const newsArticles: NewsArticle[] = [
  {
    slug: "is-blueys-happy-snaps-safe-for-kids",
    disqusIdentifier: "blog-blueys-happy-snaps-parents-guide",
    title: "Is Bluey's Happy Snaps Safe for Kids? Our Parent's Guide and Review",
    publishedAt: "2026-11-28",
    imageUrl: "/news/blueys-happy-snaps.jpg",
    imageAlt: "Official artwork for Bluey's Happy Snaps",
    openingSentence: "Bluey’s latest video game brings creativity, exploration and family fun to the screen. But is it a good choice for younger children?",
    sections: [
      {
        body: [
          "Few children's television shows capture the joy of imaginative play quite like Bluey. Now, **Bluey's Happy Snaps** brings that same playful spirit to PC and consoles, inviting young players to explore familiar locations, take photographs and create their own adventures.",
          "Developed by Gameloft Brisbane, the game offers a colourful, relaxed experience aimed at younger players and their families. More importantly, it avoids several of the common concerns parents face when choosing video games.",
          "So, how does it measure up when it comes to safety, age suitability and positive gameplay?\n",
        ].join("\n\n")
      },
      {
        heading: "Watch the launch trailer",
        body: "",
        youtubeUrl: "https://www.youtube.com/watch?v=yGizTF9pukA"
      },
      {
        heading: "Exploring Bluey's World",
        body: [
          "The story begins when Bluey and Bingo discover Dad's old camera. What follows is a photography adventure through familiar locations from the television series, including the Heeler family home, South Bank and other Brisbane landmarks.",
          "Rather than competing against enemies or racing against the clock, children explore their surroundings, photograph wildlife, discover hidden surprises and complete colourful scrapbooks.",
          "There are familiar activities inspired by the show, along with puzzles, creative challenges and opportunities to interact with favourite characters.",
          "The game also features local two-player play, allowing a parent, sibling or friend to join the adventure.",
          "It's a refreshingly simple concept that places discovery and imagination ahead of competition.",
        ].join("\n\n")
      },
      {
        heading: "Is Bluey's Happy Snaps Safe for Children?",
        body: [
          "**PlaySafe's assessment found no concerns flagged in the available game information.**",
          "The game also carries reassuring official age classifications:",
          "- **Australia:** [G (General)](https://www.classification.gov.au/titles/blueys-happy-snaps)\n- **Europe:** [PEGI 3](https://www.nintendo.com/en-gb/Games/Nintendo-Switch-games/Bluey-s-Happy-Snaps-3147278.html)\n- **North America:** ESRB E (Everyone)",
          "PlaySafe's safety report found no identified concerns across categories including violence, graphic content, strong language, sexual content, frightening themes, gambling and mature subject matter.",
          "Importantly, this means those concerns were not identified in the available evidence, rather than providing an absolute guarantee that every moment of gameplay will suit every child.",
          "For families looking for a gentle introduction to gaming, the available information is encouraging.",
        ].join("\n\n")
      },
      {
        heading: "No Online Play or In-Game Purchases",
        body: [
          "Two of the biggest considerations for parents are online interaction and spending.",
          "Bluey's Happy Snaps avoids both.",
          "According to the developer and [Steam store listing](https://store.steampowered.com/app/3064040/Blueys_Happy_Snaps/), the game features **no online play and no in-game purchases**.",
          "Although Steam lists the game as multiplayer, this refers to local two-player gameplay rather than online gaming with strangers.",
          "That means children aren't entering public multiplayer matches or communicating with unknown players through the game's own online systems.",
          "There are also no in-game microtransactions encouraging children to spend money during play.",
          "Parents should be aware that separate Standard and Deluxe editions are available, with the Deluxe Edition including additional content at an extra purchase price.",
          "For younger players, the absence of online interaction and in-game spending removes two common sources of concern.",
        ].join("\n\n")
      },
      {
        heading: "Encouraging Positive Play Beyond the Screen",
        body: [
          "One of the game's strongest features is its emphasis on creativity.",
          "Children are encouraged to explore, observe their surroundings, solve simple challenges and experiment with photography.",
          "The scrapbooking activities provide opportunities for self-expression, while the game's relaxed structure allows children to progress at their own pace.",
          "There's even a feature called *Play for Real Life*, which suggests activities families can recreate away from the screen, such as building cardboard castles or creating imaginative games using household objects.",
          "[Research involving Queensland University of Technology and the Australian Research Council Centre of Excellence for the Digital Child](https://en.bandainamcoent.eu/bluey/news/wackadoo-blueys-happy-snaps-launches-today-consoles-and-pc) also highlighted the game's support for creativity, independent decision-making and imaginative play.",
          "It's an appealing approach: digital entertainment that encourages children to keep playing after the controller has been put down.",
        ].join("\n\n")
      },
      {
        heading: "What Should Parents Consider?",
        body: [
          "Although the game is designed for young players, some children may need help understanding objectives, locating particular photography subjects or navigating the game world.",
          "Its two-player mode is also somewhat uneven. One player takes the lead with the camera while the other has a more limited supporting role, so families with two children may need to take turns.",
          "Older children who prefer fast-paced action or complex challenges may also find the experience too simple.",
          "For preschool and early-primary-school children, however, that slower pace could be one of its biggest strengths.",
        ].join("\n\n")
      },
      {
        heading: "PlaySafe's Recommendation",
        body: [
          "**Recommended — particularly for younger children and families looking for a gentle, creative gaming experience.**",
          "Bluey's Happy Snaps stands out for its family-friendly content, official age classifications, offline gameplay and lack of in-game purchases.",
          "Its focus on imagination, exploration and shared play makes it an appealing option for children experiencing video games for the first time.",
          "We think it's particularly worth considering for children around **4–8 years old**, although younger players may enjoy it with adult assistance, and older Bluey fans may still appreciate the experience.",
          "As with any game, parents should consider their child's interests, abilities and individual sensitivities.",
          "For families who enjoy the television series, Bluey's Happy Snaps looks like a positive way to bring a little more of Bluey's world into playtime.",
        ].join("\n\n")
      },
      {
        heading: "Check the Full Safety Report",
        body: [
          "Want to know more before deciding?",
          "[View the full Bluey's Happy Snaps safety report on PlaySafe.games](/games/3064040/blueys-happy-snaps) for age classifications, content considerations, gameplay features, online safety and spending information.",
          "*About this review: This is an evidence-based parental safety review using available game information, official classifications and PlaySafe's assessment. It is not a hands-on gameplay review.*",
        ].join("\n\n")
      }
    ]
  },
  {
    slug: "top-10-video-games-for-kids-under-5-on-steam",
    disqusIdentifier: "news-top-10-games-for-kids-under-5",
    title: "Top 10 Video Games for Kids Under 5 on Steam",
    publishedAt: "2026-05-09",
    imageUrl: "/news/top-10-video-games-for-kids-under-5-on-steam.jpg",
    imageAlt: "Top 10 Video Games for Kids Under 5 on Steam",
    openingSentence:
      "A great starter list for younger players, focused on simple controls, friendly themes and easy to pick up and play.",
    sections: [
      {
        heading: "1. Wobbly Life",
        body:
          "Wobbly Life is a bright and playful open-world sandbox that feels perfectly designed for young kids and families. With silly physics, gentle exploring, simple activities, and hundreds of fun interactions across its surprisingly massive world, children can play completely at their own pace without pressure or difficulty spikes. Most objectives are easy to understand with picture-based guidance and very little reading required, making it especially accessible for younger players. Local split-screen co-op is a huge highlight, creating hilarious moments for parents, siblings, and friends, while regular updates continue to add even more charm, activities, vehicles, and places to discover together.",
        youtubeUrl: "https://www.youtube.com/watch?v=2invlS5ks04",
        playStyles: [
          "Single-player",
          "Online Co-op",
          "Shared/Split Screen Co-op",
          "Shared/Split Screen",
        ],
        storeUrl: "https://store.steampowered.com/app/1211020/Wobbly_Life/",
      },
      {
        heading: "2. Lil Gator Game",
        body:
          "Lil Gator Game is a charming and relaxing open-world adventure that's a wonderful pick for younger kids who simply want to explore, play, and discover at their own pace. With no health bars, fail states, or stressful combat, children can freely climb, swim, glide, and slide across a colourful island filled with friendly characters, simple quests, and imaginative playground-style fun. The gentle gameplay encourages curiosity and creativity, while the cardboard baddies and arts-and-crafts crafting system keep everything lighthearted and playful. Its cheerful world, easygoing design, and focus on friendship and exploration make it feel like stepping into a child's imagination brought to life.",
        youtubeUrl: "https://www.youtube.com/watch?v=WB02q9IJCi4",
        playStyles: ["Single-player"],
        storeUrl: "https://store.steampowered.com/app/1586800/Lil_Gator_Game/",
      },
      {
        heading: "3. Bluey: The Videogame",
        body:
          "Perfect for preschoolers and young families, Bluey: The Videogame captures the warmth, humour, and imagination of the beloved TV show in a gentle and easy-to-play adventure. Kids can explore familiar locations like the Heeler House, playgrounds, and the creek while playing favourite games from the series such as Keepy Uppy and Chattermax Chase. Designed to be fun rather than challenging, the game encourages creativity, exploration, and family play with local multiplayer that lets parents and kids enjoy the adventure together. With colourful visuals, simple gameplay, and plenty of charming references to the show, it feels like stepping directly into an interactive episode of Bluey.",
        youtubeUrl: "https://www.youtube.com/watch?v=nC7dKKQ7ZqQ",
        playStyles: [
          "Single-player",
          "Shared/Split Screen Co-op",
          "Shared/Split Screen",
        ],
        storeUrl: "https://store.steampowered.com/app/2078350/Bluey_The_Videogame/",
      },
      {
        heading: "4. Little Kitty, Big City",
        body:
          "Little Kitty, Big City is a delightful open-world adventure that's perfect for younger kids who love animals, exploration, and silly playful moments. Players take control of a curious cat exploring a bright and peaceful city at their own pace, meeting friendly animal characters, completing simple quests, collecting adorable hats, and causing harmless chaos along the way. The relaxed gameplay has no pressure or difficulty spikes, making it ideal for children who simply want to wander, experiment, and discover new surprises. Its charming humour, gentle tone, and creative cat customisation options make it feel like an interactive cartoon full of personality and imagination.",
        youtubeUrl: "https://www.youtube.com/watch?v=gQMQxAS7a0E",
        playStyles: ["Single-player"],
        storeUrl: "https://store.steampowered.com/app/1177980/Little_Kitty_Big_City/",
      },
      {
        heading: "5. Portal Knights",
        body:
          "Portal Knights is a fantastic family-friendly alternative to Minecraft, blending colourful sandbox building with a lighter and more guided RPG adventure that can feel easier for younger players to understand. Kids can explore smaller bite-sized worlds, gather resources, build creative homes and castles, level up their character, and battle cartoon-style enemies without the harsher survival pressure found in some sandbox games. Its structured progression helps children feel consistently rewarded and rarely overwhelmed, while split-screen and online co-op make it a great game for parents, siblings, and friends to play together. With simple crafting, playful exploration, and a more directed adventure style, Portal Knights offers a gentler and more approachable take on the block-building genre.",
        youtubeUrl: "https://www.youtube.com/watch?v=kiyceY4UIVw",
        playStyles: ["Single-player", "Shared/Split Screen Co-op"],
        storeUrl: "https://store.steampowered.com/app/374040/Portal_Knights/",
      },
      {
        heading: "6. Ben 10: Power Trip",
        body:
          "Ben 10: Power Trip is a fun and approachable action adventure that's great for younger kids who enjoy superheroes, exploration, and simple combat. Missions are generally forgiving and not overly challenging, making it easy for children to enjoy the adventure while transforming into a wide variety of powerful aliens like Heatblast, Four Arms, and Diamondhead. The colourful open environments, light puzzles, and cartoon-style action capture the feel of the TV show while keeping the gameplay accessible for families. Local split-screen co-op is also included, although it unlocks shortly after the opening tutorial, allowing parents, siblings, or friends to jump in together for an enjoyable shared adventure.",
        youtubeUrl: "https://www.youtube.com/watch?v=XhnOTF3xAp8",
        playStyles: [
          "Single-player",
          "Shared/Split Screen Co-op",
          "Shared/Split Screen",
        ],
        storeUrl: "https://store.steampowered.com/app/1063040/Ben_10_Power_Trip/",
      },
      {
        heading: "7. PowerWash Simulator 2",
        body:
          "PowerWash Simulator 2 is a wonderfully relaxing and family-friendly game that turns cleaning into a surprisingly satisfying and rewarding activity for kids and parents alike. Players use power washers to spray away dirt, mud, and grime across colourful locations, creating a calm and enjoyable gameplay loop that can even help younger children understand the value of chores and tidying up. There's no pressure, time limits, or intense action, just the simple joy of transforming messy environments into sparkling clean spaces. With bright visuals, fun tools, split-screen co-op, adorable cats at your home base, and easy pick-up-and-play mechanics, it's an excellent game for winding down together while still feeling productive and engaging.",
        youtubeUrl: "https://www.youtube.com/watch?v=xt6Lkfk_Sg8",
        playStyles: [
          "Single-player",
          "Online Co-op",
          "Shared/Split Screen Co-op",
          "Shared/Split Screen",
          "Cross-Platform Multiplayer",
        ],
        storeUrl: "https://store.steampowered.com/app/2968420/PowerWash_Simulator_2/",
      },
      {
        heading: "8. Sonic Frontiers",
        body:
          "Sonic Frontiers is a fantastic open-world adventure for kids who love speed, exploration, and freedom to play their own way. The game's massive islands are packed with colourful environments, simple puzzles, platforming challenges, and rewarding collectibles that encourage curiosity and experimentation. While easy enough for younger players to jump in and enjoy, the fast movement and platforming mechanics become incredibly satisfying to master over time, giving the game strong long-term appeal. Its open-zone design lets players freely explore at Sonic's pace, making it feel less restrictive than traditional platformers, while the bright visuals, familiar characters, and exciting sense of momentum create a fun and accessible single-player adventure for families and younger gamers.",
        youtubeUrl: "https://www.youtube.com/watch?v=hv_zibBXjlg",
        playStyles: ["Single-player"],
        storeUrl: "https://store.steampowered.com/app/1237320/Sonic_Frontiers/",
      },
      {
        heading: "9. Ninja Kidz: Time Masters",
        body:
          "Perfect for younger kids and families, NINJA KIDZ: TIME MASTERS combines colourful cartoon visuals, simple side-scrolling beat 'em up gameplay, and familiar characters from the hugely popular Ninja Kidz YouTube channel. Kids can choose their favourite Ninja Kid and enjoy forgiving combat that isn't too difficult, making it approachable for children under 5 when playing together with a parent or older sibling. With local co-op for up to four players and lighthearted action, it's an easy pick for families looking for a fun and accessible first action game.",
        youtubeUrl: "https://www.youtube.com/watch?v=oZXjr1__e2A",
        storeUrl: "https://store.steampowered.com/app/2287000/NINJA_KIDZ_TIME_MASTERS/",
      },
      {
        heading: "10. Disney Dreamlight Valley",
        body:
          "Disney Dreamlight Valley is a relaxing and magical life-sim adventure that's perfect for Disney-loving families and younger players who enjoy creativity, exploration, and gentle gameplay. Players can build their own dream neighbourhood alongside beloved Disney and Pixar characters, decorate homes, garden, fish, cook, complete simple quests, and slowly restore the Valley at their own pace. The game offers hundreds of hours of calm and rewarding content with no real pressure, making it an easy world to simply unwind in and explore however you like. Regular updates continue adding new characters and activities, while the sandbox-style freedom makes it especially appealing for creative kids. There are optional microtransactions and premium cosmetics, but the game remains highly enjoyable without spending extra money, especially for players happy to simply explore and enjoy the Disney atmosphere.",
        youtubeUrl: "https://www.youtube.com/watch?v=KUl5sWbOinY",
        playStyles: ["Single-player", "Multi-player"],
        storeUrl: "https://store.steampowered.com/app/1401590/Disney_Dreamlight_Valley/",
      },
    ],
  },
  {
    slug: "is-star-wars-galactic-racer-safe-for-kids",
    disqusIdentifier: "blog-star-wars-galactic-racer-parents-guide",
    title: "Is STAR WARS: Galactic Racer Safe for Kids? Our Parent's Guide and Review",
    publishedAt: "2026-10-06",
    imageUrl: "/news/star-wars-galactic-racer.jpg",
    imageAlt: "Thumbnail from the official Star Wars: Galactic Racer launch trailer",
    openingSentence: "High-speed racing, spectacular environments and a galaxy full of competition. But is this Star Wars adventure suitable for younger players?",
    sections: [
      {
        body: [
          "For generations, Star Wars has captured the imagination of children and adults alike. From lightsaber battles to the iconic podracing sequences, the franchise has introduced audiences to some of science fiction's most memorable adventures.",
          "**STAR WARS: Galactic Racer**, developed by Fuse Games and released on [6 October 2026](https://www.starwars.com/news/star-wars-galactic-racer-reveal-trailer), brings the excitement of futuristic racing to a new generation of players.",
          "But beneath its familiar Star Wars branding is a competitive racing game featuring aggressive driving, underground gambling themes and online multiplayer.",
          "So, is it a suitable choice for children?",
        ].join("\n\n"),
      },
      {
        heading: "Watch the launch trailer",
        body: "",
        youtubeUrl: "https://www.youtube.com/watch?v=pR-V3j-sc7s",
      },
      {
        heading: "Racing in a Galaxy Far, Far Away",
        body: [
          "Set after the fall of the Empire, Galactic Racer introduces players to an unofficial racing league operating in the Outer Rim.",
          "Players take on the role of Shade, a racer seeking revenge and recognition, competing across dangerous circuits in a variety of futuristic vehicles, including podracers, speeder bikes and landspeeders.",
          "Unlike traditional racing games, Galactic Racer encourages physical competition between vehicles. Players can collide with opponents and attempt to eliminate rivals from races.",
          "The game combines vehicle customisation, strategic decision-making and an ongoing campaign with high-speed action.",
          "It's an exciting premise for young Star Wars fans, although the experience is considerably more intense than family-oriented racing games such as Mario Kart.",
        ].join("\n\n"),
      },
      {
        heading: "Is STAR WARS: Galactic Racer Safe for Children?",
        body: [
          "**PlaySafe's assessment identified several potential concerns that parents should consider before allowing their children to play.**",
          "Official age classifications vary considerably between regions:",
          "- **Australia:** [PG](https://www.classification.gov.au/titles/star-wars-galactic-racertm-0)\n- **Europe:** PEGI 12\n- **Germany:** USK 6\n- **Saudi Arabia:** 12\n- **South Korea:** 15\n- **Taiwan:** 12+",
          "Australia's PG classification is relatively accessible, but the European PEGI 12 rating suggests that some elements may be better suited to older children.",
          "The primary concerns identified by PlaySafe include:",
          "- Violence and aggressive competition\n- Coarse language\n- Gambling themes\n- Online interaction\n- Additional purchases",
          "Parents should look beyond the Star Wars branding and consider these individual elements when deciding whether the game is appropriate.",
        ].join("\n\n"),
      },
      {
        heading: "Violence and Aggressive Racing",
        body: [
          "While Galactic Racer is primarily a racing game, combat between vehicles forms part of its gameplay.",
          "Players are encouraged to drive aggressively, damage competing vehicles and use collisions to gain an advantage.",
          "The violence appears to be predominantly centred around fictional vehicle combat rather than direct combat between characters.",
          "PlaySafe did not identify evidence of graphic violence or gore in the available game information. However, this does not guarantee that such content is entirely absent.",
          "Children who are comfortable with action-packed Star Wars movies and competitive racing games may find the intensity manageable. More sensitive children could find the collisions, destruction and constant pressure overwhelming.",
        ].join("\n\n"),
      },
      {
        heading: "Gambling Themes",
        body: [
          "One of the less obvious concerns is the game's underground racing setting.",
          "The fictional racing league operates within a world where gambling, criminal organisations, reputation and financial rewards are part of the surrounding culture.",
          "The Australian PG classification lists mild gambling themes, mild drug references and scary scenes.",
          "It is important to distinguish between gambling references within a fictional storyline and actual gambling mechanics involving real money.",
          "The available information does not establish that players can gamble with real money, but parents concerned about the normalisation of gambling should be aware of its presence within the game's narrative.",
        ].join("\n\n"),
      },
      {
        heading: "Online Multiplayer and Safety",
        body: [
          "Galactic Racer offers both a single-player campaign and competitive online multiplayer, including cross-platform play.",
          "While online racing can be an enjoyable social experience, it introduces additional considerations for younger players, particularly when competing against strangers.",
          "Parents should investigate the game's communication features, privacy settings and available multiplayer restrictions before enabling online play.",
          "The available information does not fully establish what voice or text communication options are available.",
          "Fortunately, the single-player campaign offers an alternative for families who prefer to avoid online interaction altogether.",
          "For younger children, starting with single-player mode would be our preferred approach.",
        ].join("\n\n"),
      },
      {
        heading: "In-Game Purchases and Additional Content",
        body: [
          "The game is available in Standard and Deluxe editions, with additional downloadable content also available for purchase.",
          "The Deluxe content includes exclusive vehicles, vehicle designs, racing challenges, multiplayer profile customisation and a digital art book.",
          "Official classifications also identify in-game purchases as a consideration.",
          "However, the available evidence does not establish whether the game contains repeatable microtransactions, premium currencies or randomised paid rewards.",
          "Parents should enable purchase restrictions where appropriate and explain to children that additional content may cost real money.",
          "The Standard Edition may be a sensible starting point for families.",
        ].join("\n\n"),
      },
      {
        heading: "Are There Positive Gameplay Benefits?",
        body: [
          "Despite its more mature themes, Galactic Racer offers several opportunities for players to develop and practise useful gaming skills.",
          "High-speed racing can involve hand-eye coordination, concentration, reaction timing and spatial awareness.",
          "Vehicle customisation and different handling characteristics may also encourage experimentation, strategic thinking and problem-solving.",
          "Learning racing circuits and improving performance over time can reward patience, practice and persistence.",
          "These are potential benefits of the gameplay rather than proven educational outcomes. Galactic Racer is designed primarily for entertainment, not as an educational experience.",
        ].join("\n\n"),
      },
      {
        heading: "What Should Parents Consider?",
        body: [
          "Galactic Racer is likely to appeal most to children who already enjoy racing games, science fiction and competitive challenges.",
          "Its fast-paced gameplay and aggressive opponents may lead to frustration, especially for younger or inexperienced players.",
          "The revenge-driven storyline and underground racing culture also give the game a more mature atmosphere than many other Star Wars titles aimed at children.",
          "Parents of younger players may wish to watch some gameplay first, supervise initial sessions and establish clear boundaries around online play and spending.",
        ].join("\n\n"),
      },
      {
        heading: "PlaySafe's Recommendation",
        body: [
          "**Recommended with parental guidance — particularly for children aged 12 and older.**",
          "STAR WARS: Galactic Racer offers an appealing combination of imaginative science fiction, competitive racing and vehicle customisation.",
          "While Australia’s PG classification means some younger children may find the game suitable with parental guidance, we would generally recommend it for ages 12 and above, taking into account its combat-focused racing, gambling references and online features.",
          "For children aged 8–11 who are experienced gamers and enthusiastic Star Wars fans, supervised single-player sessions may be appropriate, depending on their maturity and individual sensitivities.",
          "For younger children, gentler racing alternatives such as Mario Kart or LEGO 2K Drive may offer a more accessible introduction to the genre, although parents should review their online and spending features separately.",
          "Galactic Racer isn't necessarily an unsuitable game for children, but it is one where how a child plays matters almost as much as what they play.",
        ].join("\n\n"),
      },
      {
        heading: "Check the Full Safety Report",
        body: [
          "Want to know more before deciding?",
          "[View the full STAR WARS: Galactic Racer safety report on PlaySafe.games](/games/4078430/star-wars-galactic-racertm) for age classifications, content considerations, gameplay features, online safety and spending information.",
          "*About this review: This is an evidence-based parental safety review using available game information, official classification information reported by Steam and PlaySafe's assessment. It is not a hands-on gameplay review. PlaySafe's recommended age is editorial guidance, not an official classification.*",
        ].join("\n\n"),
      },
    ],
  },
];

export function getAllNewsArticles() {
  return [...newsArticles].sort(
    (firstArticle, secondArticle) =>
      new Date(secondArticle.publishedAt).getTime() -
      new Date(firstArticle.publishedAt).getTime(),
  );
}

export function getNewsArticle(slug: string) {
  return newsArticles.find((article) => article.slug === slug);
}

export function formatNewsDate(date: string) {
  return new Intl.DateTimeFormat("en-AU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
}

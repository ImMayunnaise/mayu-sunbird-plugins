// @description Speak in a mood: uwu, shy, neko, tsundere, yandere or mommy. Pick one with the button in the message box, in French or English
// @version 1.1.0
// @author Mayu
// @permissions messages
// @min-sunbird 0.8.6

/** @typedef {"off" | "uwu" | "shy" | "neko" | "tsundere" | "yandere" | "mommy"} Mood */
/** @typedef {"fr" | "en"} Lang */

/** @type {{ value: Mood, label: string }[]} */
const MOODS = [
  { value: "off", label: "Off" },
  { value: "uwu", label: "UwU" },
  { value: "shy", label: "Shy" },
  { value: "neko", label: "Neko" },
  { value: "tsundere", label: "Tsundere" },
  { value: "yandere", label: "Yandere" },
  { value: "mommy", label: "Mommy" },
];

const settings = phoenix.settings.define({
  mood: {
    type: "select",
    title: "Mood",
    description: "Also picked with the button in the message box",
    options: MOODS,
    default: "off",
    onChange() {
      refreshButton();
    },
  },
  intensity: {
    type: "slider",
    title: "Intensity",
    description: "1 light, 2 medium, 3 extreme",
    min: 1,
    max: 3,
    step: 1,
    default: 2,
  },
  language: {
    type: "select",
    title: "Language",
    description: "Auto guesses French or English from each message",
    options: [
      { value: "auto", label: "Auto" },
      { value: "fr", label: "French" },
      { value: "en", label: "English" },
    ],
    default: "auto",
  },
});

// ---------------------------------------------------------------- helpers

/** @param {number} p */
const chance = (p) => Math.random() < p;
/** @template T @param {T[]} list @returns {T} */
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const FR_WORDS = /\b(je|tu|il|elle|on|nous|vous|le|la|les|un|une|des|du|de|et|est|pas|que|qui|moi|toi|ça|ca|c'est|j'ai|mais|avec|pour|dans|très|trop|oui|non|bonjour|salut|merci|quoi|comment)\b/gi;
const EN_WORDS = /\b(i|you|he|she|we|they|the|a|an|and|is|are|not|what|that|this|it|to|of|in|my|your|yes|no|hello|hi|thanks|how|why|with|for|me)\b/gi;

/** @param {string} text @returns {Lang} */
function language(text) {
  const forced = settings.language;
  if (forced === "fr" || forced === "en") return forced;
  const fr = (text.match(FR_WORDS)?.length ?? 0) + 2 * (text.match(/[éèêàùçâîôûœ]/gi)?.length ?? 0);
  const en = text.match(EN_WORDS)?.length ?? 0;
  return fr >= en && fr > 0 ? "fr" : en > 0 ? "en" : "fr";
}

/** `to` in the case of `from`: all caps, capitalised or lower. @param {string} from @param {string} to */
function caseLike(from, to) {
  if (from.length > 1 && from === from.toUpperCase() && from !== from.toLowerCase()) return to.toUpperCase();
  if (from[0] && from[0] === from[0].toUpperCase() && from[0] !== from[0].toLowerCase()) {
    return to[0].toUpperCase() + to.slice(1);
  }
  return to;
}

/** "B-bonjour", "h-hum", and "I-I" for a one-letter word. @param {string} word */
function stutter(word) {
  const first = word.match(/^\p{L}/u)?.[0];
  if (!first) return word;
  return `${first}-${word}`;
}

/** Applies `f` to each word (letters, digits and apostrophes) of `text`. @param {string} text @param {(w: string) => string} f */
const words = (text, f) =>
  text.replace(/[\p{L}\p{N}'’]+/gu, (w, at) => (text[at - 1] === "-" || text[at + w.length] === "-" ? w : f(w)));

/** r and l to w, keeping case. @param {string} text @param {number} p */
function wify(text, p) {
  return text.replace(/[rlRL]/g, (c) => (chance(p) ? (c === c.toUpperCase() ? "W" : "w") : c));
}

/** n before a vowel to ny: "nyo", "maintenyant". @param {string} text @param {number} p */
function nyafy(text, p) {
  return text.replace(/([nN])([aeiouéèêàâ])/g, (m, n, v) => (chance(p) ? `${n}y${v}` : m));
}

/** Splits text into sentences, keeping their end punctuation and spacing. @param {string} text */
function sentences(text) {
  return text.match(/[^.!?…]+[.!?…]*\s*/g) ?? [text];
}

/** Adds `tail` before the trailing spaces of `sentence`. @param {string} sentence @param {string} tail */
function endWith(sentence, tail) {
  const m = sentence.match(/^([\s\S]*?)(\s*)$/);
  return m ? `${m[1]}${tail}${m[2]}` : sentence + tail;
}

/** `tail` after `text`, with "..." first when the text ends mid-sentence. @param {string} text @param {string} tail */
function withTail(text, tail) {
  const body = text.trimEnd();
  return /[\p{L}\p{N}]$/u.test(body) && !/^\s*\.\.\./.test(tail) ? `${body}...${tail}` : body + tail;
}

// ---------------------------------------------------------------- moods

// Each mood's vocabulary, in French and English. `swap` replaces whole words or
// phrases (any case), each with one of several choices; the rest are added
// around the text: `start` before it, `tail` after it, `mid` between sentences.

/** @typedef {{ swap: Record<string, string[]>, start: string[], tail: string[], mid: string[], faces: string[] }} Vocab */

/** @type {Record<Exclude<Mood, "off">, Record<Lang, Vocab>>} */
const VOCAB = {
  uwu: {
    fr: {
      swap: {
        "bonjour": ["bonjouw", "coucouwu"], "salut": ["sawut", "coucou~"], "coucou": ["coucouwu"],
        "bonsoir": ["bonsoiw"], "bonne nuit": ["bonne nyuit~", "dodo~"], "au revoir": ["au wevoiw", "bye bye~"],
        "merci": ["mewci", "mewci beaucoup"], "s'il te plaît": ["s'il te pwait", "stp stp stp"], "s'il vous plaît": ["s'il vous pwait"],
        "désolé": ["désowé", "pawdon"], "désolée": ["désowée"], "pardon": ["pawdon"],
        "oui": ["ouiii", "voui", "ouiwi"], "non": ["nyon", "nan nan"], "peut-être": ["peut-êtwe"],
        "mignon": ["mignyon", "kawaii"], "mignonne": ["mignyonne", "kawaii"], "trop": ["twop", "twooop"],
        "petit": ["pitit", "smol"], "petite": ["pitite", "smol"], "ami": ["ami-ami", "fwiend"], "amie": ["amie-amie"],
        "manger": ["miam-miam"], "dormir": ["faiwe dodo"], "chat": ["minou", "nyan"], "chien": ["toutou"],
        "génial": ["gényal", "twop bien"], "super": ["supew"], "triste": ["twiste", "tout twiste"],
        "content": ["tout content"], "contente": ["toute contente"], "bisous": ["bisouwu", "mwah"],
        "câlin": ["câwin", "gwos câwin"], "quoi": ["quoi ?? owo"], "jeu": ["jeu-jeu"], "jouer": ["jouew"],
      },
      start: ["Hihi, ", "Uwu, ", "Owo, ", "Nyaa~ ", "Hehe~ "],
      tail: [" uwu", " owo", " >w<", " ^w^", " :3", " (◕ᴗ◕✿)", " ✧w✧", " (｡•̀ᴗ-)✧", " ʕ•ᴥ•ʔ", " (=^･ω･^=)", " ~", " hihi"],
      mid: ["*rougit*", "*se cache*", "*remue la queue*", "*câlin*", "*sautille*", "*fait des yeux brillants*", "*tourne sur elle-même*"],
      faces: ["uwu", "owo", ">w<", "^w^", ":3", "UwU", "OwO", "x3", "^^"],
    },
    en: {
      swap: {
        "hello": ["hewwo", "hai hai"], "hi": ["hai", "hiii"], "hey": ["hey hey", "hai"], "bye": ["bai bai", "bye bye~"],
        "good night": ["nyight nyight", "sweet dweams"], "thanks": ["fank u", "thankies"], "thank you": ["fank you", "thankies"],
        "please": ["pwease", "pwetty pwease"], "sorry": ["sowwy", "sowwy sowwy"], "yes": ["yesh", "yus"], "no": ["nu", "nuuu"],
        "cute": ["kawaii", "cutesy"], "small": ["smol"], "little": ["widdle", "smol"], "friend": ["fwend", "fwiendo"],
        "friends": ["fwends"], "love": ["wuv"], "what": ["wut", "nani"], "really": ["weawwy"], "very": ["vewy"],
        "pretty": ["pwetty"], "sleep": ["sweepy time"], "tired": ["sweepy"], "eat": ["nom nom"], "food": ["noms"],
        "cat": ["kitty", "nyan"], "dog": ["doggo", "puppers"], "great": ["gweat"], "awesome": ["pawsome"],
        "sad": ["sadge", "sad :("], "happy": ["happi"], "game": ["gamey"], "play": ["pway"], "the": ["da", "teh"],
      },
      start: ["Hehe, ", "Uwu, ", "Owo, ", "Nyaa~ ", "Hiii~ "],
      tail: [" uwu", " owo", " >w<", " ^w^", " :3", " (◕ᴗ◕✿)", " ✧w✧", " (｡•̀ᴗ-)✧", " ʕ•ᴥ•ʔ", " (=^･ω･^=)", " ~", " hehe"],
      mid: ["*blushes*", "*hides*", "*wags tail*", "*hugs*", "*bounces*", "*sparkly eyes*", "*twirls*", "*nuzzles*"],
      faces: ["uwu", "owo", ">w<", "^w^", ":3", "UwU", "OwO", "x3", "^^"],
    },
  },
  shy: {
    fr: {
      swap: {
        "je pense": ["j-je crois... peut-être", "enfin... je pense"], "je crois": ["j-je crois..."], "je veux": ["j-j'aimerais bien... si ça va"],
        "je sais pas": ["j-je sais pas trop..."], "oui": ["o-oui...", "si tu veux..."], "non": ["n-non... enfin...", "p-pas vraiment..."],
        "merci": ["m-merci beaucoup...", "m-merci... vraiment"], "salut": ["s-salut...", "c-coucou..."], "bonjour": ["b-bonjour..."],
        "coucou": ["c-coucou..."], "désolé": ["d-désolé... vraiment", "p-pardon..."], "désolée": ["d-désolée... vraiment"],
        "d'accord": ["d-d'accord...", "o-ok..."], "ok": ["o-ok..."], "tu veux": ["t-tu voudrais... peut-être"],
        "c'est": ["c-c'est"], "j'ai": ["j-j'ai"], "moi": ["m-moi..."], "toi": ["t-toi..."],
      },
      start: ["Euh... ", "Hum... ", "B-bah... ", "E-enfin... ", "Heu... ", "J-je... ", "D-dis... ", "P-pardon de déranger mais... "],
      tail: [" (⁄ ⁄•⁄ω⁄•⁄ ⁄)", " (〃▽〃)", " >///<", " (//ω//)", " (〃ω〃)", " (*/ω＼*)", " ..."],
      mid: ["*rougit*", "*baisse les yeux*", "*joue avec ses doigts*", "*se cache derrière ses mains*", "*murmure*", "*tout bas*"],
      faces: [">///<", "(//ω//)", "(〃▽〃)", "..."],
    },
    en: {
      swap: {
        "i think": ["I-I think... maybe", "um... I think"], "i want": ["I-I'd like... if that's okay"], "i don't know": ["I-I'm not sure..."],
        "yes": ["y-yes...", "if you want..."], "no": ["n-no... I mean...", "n-not really..."], "thanks": ["t-thanks...", "t-thank you so much..."],
        "thank you": ["t-thank you... really"], "hi": ["h-hi...", "um, hi..."], "hello": ["h-hello..."], "hey": ["h-hey..."],
        "sorry": ["s-sorry... really", "s-sorry..."], "okay": ["o-okay..."], "ok": ["o-ok..."], "do you want": ["w-would you maybe want"],
        "i'm": ["I-I'm"], "it's": ["i-it's"], "me": ["m-me..."], "you": ["y-you"],
      },
      start: ["Um... ", "Uh... ", "W-well... ", "E-erm... ", "S-so... ", "I-I... ", "S-sorry to bother but... "],
      tail: [" (⁄ ⁄•⁄ω⁄•⁄ ⁄)", " (〃▽〃)", " >///<", " (//ω//)", " (〃ω〃)", " (*/ω＼*)", " ..."],
      mid: ["*blushes*", "*looks away*", "*fidgets*", "*hides face*", "*whispers*", "*quietly*"],
      faces: [">///<", "(//ω//)", "(〃▽〃)", "..."],
    },
  },
  neko: {
    fr: {
      swap: {
        "bonjour": ["bonjour nya", "miaou-jour"], "salut": ["miaou", "salut nya"], "coucou": ["coucou nya", "mrrrp"],
        "bonne nuit": ["bonne nyuit", "dodo en boule"], "maintenant": ["maintenyant"], "non": ["nyon"], "oui": ["oui nya", "mrrp oui"],
        "merci": ["merci nya", "mewci"], "manger": ["manger des croquettes"], "dormir": ["faire une sieste au soleil"],
        "parfait": ["purrfait"], "génial": ["miaougnifique"], "magnifique": ["miaougnifique"], "content": ["ronronnant"],
        "contente": ["ronronnante"], "fatigué": ["en mode sieste"], "fatiguée": ["en mode sieste"], "énervé": ["toutes griffes dehors"],
        "ami": ["copain de gouttière"], "chat": ["congénère"], "chien": ["ennemi juré"], "poisson": ["poissooon"],
        "maison": ["panier"], "lit": ["coussin"], "nouveau": ["nyouveau"], "nouvelle": ["nyouvelle"],
      },
      start: ["Nya~ ", "Mrrp, ", "Miaou, ", "Nyan nyan, "],
      tail: [" nya~", " nyan~", " miaou~", " :3", " nya ♪", " mrrrp", " =^.^=", " (=^･ω･^=)", " ฅ^•ω•^ฅ", " prrr~"],
      mid: ["*ronronne*", "*s'étire*", "*remue la queue*", "*fait sa toilette*", "*pousse un verre de la table*", "*se roule en boule*", "*bat des oreilles*"],
      faces: [":3", "=^.^=", "ฅ^•ω•^ฅ", "(=^･ω･^=)"],
    },
    en: {
      swap: {
        "hello": ["hello nya", "mewllo"], "hi": ["mew", "hi nya"], "hey": ["mrrp", "hey nya"], "now": ["nyow"], "no": ["nyo"],
        "nice": ["nyice"], "new": ["nyew"], "night": ["nyight"], "yes": ["yes nya", "mrrp yes"], "thanks": ["thanks nya", "mewci"],
        "perfect": ["purrfect"], "awesome": ["pawsome"], "amazing": ["ameowzing"], "possible": ["pawsible"], "friend": ["furriend"],
        "friends": ["furriends"], "eat": ["eat some kibble"], "sleep": ["nap in the sun"], "tired": ["nap-ready"],
        "angry": ["claws out"], "dog": ["sworn enemy"], "fish": ["fishies"], "house": ["cardboard box"], "bed": ["warm spot"],
        "what": ["mew?"], "never": ["nyever"], "know": ["knyow"],
      },
      start: ["Nya~ ", "Mrrp, ", "Mew, ", "Nyan nyan, "],
      tail: [" nya~", " nyan~", " meow~", " :3", " nya ♪", " mrrrp", " =^.^=", " (=^･ω･^=)", " ฅ^•ω•^ฅ", " purr~"],
      mid: ["*purrs*", "*stretches*", "*swishes tail*", "*grooms paw*", "*knocks a cup off the table*", "*curls up*", "*ears twitch*"],
      faces: [":3", "=^.^=", "ฅ^•ω•^ฅ", "(=^･ω･^=)"],
    },
  },
  tsundere: {
    fr: {
      swap: {
        "merci": ["m-merci... c'est pas comme si ça me touchait hein", "ouais ouais, merci"], "oui": ["o-ouais, si tu veux", "bon... oui"],
        "non": ["non ! enfin... non", "évidemment que non"], "je t'aime bien": ["je te supporte, c'est tout"], "tu me manques": ["c'est calme sans toi, c'est tout"],
        "salut": ["ah, c'est toi", "tiens, t'es là"], "bonjour": ["ah, c'est toi"], "coucou": ["ah, t'es là toi"],
        "désolé": ["c'est pas ma faute ! ...mais pardon", "hmpf, désolé"], "désolée": ["c'est pas ma faute ! ...mais pardon"],
        "j'aime": ["j'ai rien contre", "ça se supporte"], "génial": ["pas mal, j'imagine", "potable"], "trop bien": ["pas mal, j'imagine"],
        "content": ["pas mécontent"], "contente": ["pas mécontente"], "aide": ["coup de main (pour cette fois)"],
        "ok": ["bon, ok", "si t'insistes"], "d'accord": ["bon, d'accord", "si t'insistes"], "bravo": ["pas mal... pour toi"],
      },
      start: ["Hmpf. ", "B-baka ! ", "C'est pas comme si ça m'intéressait, mais ", "Tch. ", "J-je dis ça comme ça hein ! ", "Pff. ", "Écoute bien parce que je le dirai qu'une fois : ", "Ne te fais pas d'idées, mais "],
      tail: [" ...b-baka !", " Hmpf !", " C'est pas pour toi hein !", " N-ne te fais pas d'idées !", " ...idiot.", " Pff.", " Tch.", " C'est tout !", " Et arrête de sourire !"],
      mid: ["*croise les bras*", "*détourne le regard*", "*rougit (de colère, évidemment)*", "*tape du pied*", "*boude*"],
      faces: ["(¬_¬)", "(￣^￣)", "( ˘︹˘ )", "(╯︵╰,)"],
    },
    en: {
      swap: {
        "thanks": ["t-thanks... not that I care", "yeah yeah, thanks"], "thank you": ["t-thank you... whatever"], "yes": ["f-fine, yes", "ugh, yes"],
        "no": ["no! I mean... no", "obviously not"], "i like you": ["I can tolerate you"], "i miss you": ["it's quiet without you, that's all"],
        "hi": ["oh, it's you", "hmph, hi"], "hello": ["oh, it's you"], "hey": ["oh, you're here"], "sorry": ["it's not my fault! ...but sorry", "hmph, sorry"],
        "i love": ["I don't hate", "I can tolerate"], "awesome": ["not bad, I guess", "passable"], "great": ["fine, I guess"],
        "happy": ["not unhappy"], "help": ["help (just this once)"], "ok": ["fine", "if you insist"], "okay": ["fine", "if you insist"],
        "good job": ["not bad... for you"], "cute": ["not ugly, I guess"],
      },
      start: ["Hmph. ", "B-baka! ", "It's not like I care, but ", "Tch. ", "I-I'm only saying this once! ", "Ugh. ", "Don't get the wrong idea, but ", "Listen, because I won't repeat it: "],
      tail: [" ...b-baka!", " Hmph!", " It's not for you or anything!", " D-don't get the wrong idea!", " ...idiot.", " Ugh.", " Tch.", " That's all!", " And stop smiling!"],
      mid: ["*crosses arms*", "*looks away*", "*blushes (from anger, obviously)*", "*taps foot*", "*pouts*"],
      faces: ["(¬_¬)", "(￣^￣)", "( ˘︹˘ )", "(╯︵╰,)"],
    },
  },
  // Devoted, clingy and a little eerie: love is fine, but never jealousy,
  // suspicion or blame, which would read badly sent to someone by mistake.
  yandere: {
    fr: {
      swap: {
        "au revoir": ["tu reviens vite, hein ?~ ♡", "je t'attendrai ici~ ♡"], "bye": ["reviens vite ♡"], "à plus": ["je t'attendrai~ ♡", "à très vite~ ♡"],
        "à demain": ["je compte les heures jusqu'à demain~ ♡"], "bonne nuit": ["fais de beaux rêves... de moi ♡", "dors bien, je veille sur toi~ ♡"],
        "salut": ["ah, te voilà enfin~ ♡", "je t'attendais~"], "bonjour": ["je t'attendais~ ♡", "ah, te voilà enfin~"], "bonsoir": ["te voilà enfin~ ♡"],
        "coucou": ["coucou toi~ ♡"], "merci": ["merci~ je ferais tout pour toi ♡", "merci, tu es adorable ♡"], "oui": ["oui~ tout ce que tu veux ♡"],
        "toujours": ["pour toujours et à jamais~ ♡"], "je sais": ["je sais tout de toi~ ♡"], "tu me manques": ["tu me manques à chaque seconde ♡"],
        "je t'aime": ["je t'aime plus que tout au monde ♡"], "content": ["tellement content d'être avec toi"], "contente": ["tellement contente d'être avec toi"],
        "ensemble": ["ensemble pour toujours ♡"], "plus tard": ["plus tard... promis ?~"], "peut-être": ["sûrement~ ♡"], "génial": ["parfait, comme toi ♡"],
      },
      start: ["Hehe~ ", "Te voilà~ ", "Je savais que tu viendrais~ ", "Ehehe... ", "Mon petit cœur~ "],
      tail: [" hehe~ ♡", " je pense à toi tout le temps ♡", " je me souviens de tout~ ♡", " reste encore un peu~ ♡", " je serai toujours là pour toi ♡", " ne m'oublie pas, hein ?~ ♡", " je t'attendais~", " ehehe~ ♡", " tu es mon rayon de soleil ♡", " c'est notre petit secret~ ♡", " je ferais tout pour toi~ ♡", " ♡♡"],
      mid: ["*sourit un peu trop*", "*penche la tête*", "*ne cligne pas des yeux*", "*rit doucement*", "*serre son doudou*", "*fredonne*", "*dessine des cœurs*"],
      faces: ["(◕‿◕)♡", "(｡◕‿◕｡)", "(◕ᴗ◕✿)", "( ◡‿◡ )♡"],
    },
    en: {
      swap: {
        "bye": ["come back soon, okay?~ ♡", "I'll be waiting right here~ ♡"], "goodbye": ["come back soon~ ♡"], "see you": ["see you very soon~ ♡"], "see you tomorrow": ["I'll count the hours until tomorrow~ ♡"],
        "see you later": ["I'll be waiting~ ♡"], "good night": ["sweet dreams... of me ♡", "sleep well, I'll watch over you~ ♡"],
        "hi": ["oh, there you are~ ♡", "I was waiting~"], "hello": ["there you are~ ♡", "I was waiting~"], "hey": ["hey you~ ♡"],
        "thanks": ["thanks~ I'd do anything for you ♡", "thank you, you're adorable ♡"], "thank you": ["thank you~ I'd do anything for you ♡"],
        "yes": ["yes~ anything you want ♡"], "always": ["always and forever~ ♡"], "i know": ["I know everything about you~ ♡"],
        "i miss you": ["I miss you every second ♡"], "i love you": ["I love you more than anything ♡"], "happy": ["so happy to be with you"],
        "together": ["together forever ♡"], "later": ["later... promise?~"], "maybe": ["surely~ ♡"], "awesome": ["perfect, just like you ♡"],
      },
      start: ["Hehe~ ", "There you are~ ", "I knew you'd come~ ", "Ehehe... ", "My sweetheart~ "],
      tail: [" hehe~ ♡", " I think about you all the time ♡", " I remember everything~ ♡", " stay a little longer~ ♡", " I'll always be here for you ♡", " don't forget me, okay?~ ♡", " I was waiting~", " ehehe~ ♡", " you're my sunshine ♡", " it's our little secret~ ♡", " I'd do anything for you~ ♡", " ♡♡"],
      mid: ["*smiles a little too much*", "*tilts head*", "*doesn't blink*", "*giggles softly*", "*hugs plushie*", "*hums*", "*doodles hearts*"],
      faces: ["(◕‿◕)♡", "(｡◕‿◕｡)", "(◕ᴗ◕✿)", "( ◡‿◡ )♡"],
    },
  },
  mommy: {
    fr: {
      swap: {
        "bonjour": ["bonjour mon cœur~", "coucou mon trésor ♡"], "salut": ["coucou mon chou~", "hey mon trésor~"], "coucou": ["coucou mon petit cœur ♡"],
        "bonsoir": ["bonsoir mon trésor~"], "bonne nuit": ["bonne nuit mon cœur, dors bien ♡", "au lit, et fais de beaux rêves ♡"], "au revoir": ["à tout à l'heure mon cœur, fais attention à toi ♡"],
        "à plus": ["à plus mon trésor, prends soin de toi ♡"], "à demain": ["à demain mon cœur, repose-toi bien ♡"], "bye": ["bye mon chou, couvre-toi bien ♡"],
        "merci": ["merci mon trésor ♡", "c'est gentil ça, merci mon cœur"], "de rien": ["avec plaisir mon cœur ♡"], "pardon": ["oups, pardon mon cœur"],
        "oui": ["oui mon cœur", "bien sûr mon trésor"], "non": ["non non mon chou"], "ça va": ["ça va mon trésor"], "tu vas bien": ["tu vas bien mon cœur"],
        "bravo": ["bravo mon cœur ♡"], "bien joué": ["bien joué mon trésor ♡"], "courage": ["courage mon cœur"],
        "bonne chance": ["bonne chance mon trésor"], "t'inquiète": ["t'inquiète pas mon cœur"],
        "c'est pas grave": ["c'est pas grave mon cœur"], "dodo": ["au dodo mon chou ♡"], "attention": ["fais bien attention à toi"],
        "génial": ["c'est merveilleux mon cœur ♡"], "super": ["c'est super ça, bravo mon trésor"], "trop bien": ["trop bien mon cœur ♡"],
        "bon appétit": ["bon appétit mon trésor"], "joyeux anniversaire": ["joyeux anniversaire mon trésor ♡"],
      },
      start: ["Mon cœur~ ", "Oh mon trésor, ", "Viens là mon chou, ", "Mmh, ", "Alors mon cœur, "],
      tail: [" ♡", " tu as bien mangé au moins ?", " n'oublie pas de boire de l'eau ♡", " je suis fière de toi ♡", " couvre-toi bien, hein ?", " va pas te coucher trop tard~",
        " prends soin de toi mon cœur ♡", " tu sais que tu peux tout me dire ♡", " câlin ♡", " bisous sur le front ♡", " t'es le meilleur trésor du monde ♡", " repose-toi un peu, d'accord ?"],
      mid: ["*caresse tes cheveux*", "*te borde*", "*t'apporte un chocolat chaud*", "*remet ton écharpe*", "*te fait un câlin*", "*sourit tendrement*", "*te prépare un goûter*"],
      faces: ["(｡•ᴗ•｡)♡", "(◕‿◕)", "(っ˘ω˘ς )", "( ˘͈ ᵕ ˘͈♡)"],
    },
    en: {
      swap: {
        "hello": ["hello sweetie~", "hi there, sweetheart ♡"], "hi": ["hi honey~", "hey sweetie ♡"], "hey": ["hey sweetheart~"], "good morning": ["good morning sunshine ♡"],
        "good night": ["good night sweetie, sleep tight ♡", "off to bed now, sweet dreams ♡"], "goodbye": ["bye sweetie, be careful out there ♡"], "bye": ["bye honey, bundle up ♡"],
        "see you": ["see you soon, sweetheart ♡"], "see you tomorrow": ["see you tomorrow, get some rest ♡"], "thanks": ["thank you, sweetie ♡"], "thank you": ["thank you, honey ♡"],
        "sorry": ["oops, sorry sweetie"], "yes": ["yes, sweetie", "of course, honey"], "no": ["no no, sweetie"], "how are you": ["how are you, sweetie"],
        "good job": ["good job, sweetie ♡"], "well done": ["well done, honey ♡"], "good luck": ["good luck, honey"],
        "don't worry": ["don't worry, sweetie"], "it's okay": ["it's okay, sweetheart"], "be careful": ["be careful, honey ♡"],
        "awesome": ["that's wonderful, sweetie ♡"], "great": ["that's great, well done honey"], "happy birthday": ["happy birthday, sweetie ♡"],
        "enjoy your meal": ["enjoy your meal, honey"],
      },
      start: ["Sweetie~ ", "Oh honey, ", "Come here, sweetheart, ", "Mmh, ", "Well, sweetie, "],
      tail: [" ♡", " did you eat something?", " don't forget to drink water ♡", " I'm so proud of you ♡", " bundle up, okay?", " don't stay up too late~",
        " take care of yourself, sweetie ♡", " you can always talk to me ♡", " hugs ♡", " forehead kiss ♡", " you're the best, honey ♡", " get some rest, okay?"],
      mid: ["*pats your head*", "*tucks you in*", "*brings you hot cocoa*", "*fixes your scarf*", "*gives you a hug*", "*smiles warmly*", "*makes you a snack*"],
      faces: ["(｡•ᴗ•｡)♡", "(◕‿◕)", "(っ˘ω˘ς )", "( ˘͈ ᵕ ˘͈♡)"],
    },
  },
};

/** Replaces the vocabulary's words and phrases, longest first, with probability `p`. @param {string} text @param {Record<string, string[]>} swap @param {number} p */
function swapWords(text, swap, p) {
  const keys = Object.keys(swap).sort((a, b) => b.length - a.length);
  if (!keys.length) return text;
  const escaped = keys.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, "['’]"));
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(${escaped.join("|")})(?![\\p{L}\\p{N}])`, "giu");
  return text.replace(re, (m) => {
    const key = m.toLowerCase().replace(/’/g, "'");
    const choices = swap[key];
    return choices && chance(p) ? caseLike(m, pick(choices)) : m;
  });
}

/** Adds `extra` between sentences with probability `p` each, as placeholders into `kept`. @param {string} text @param {string[]} extra @param {number} p @param {string[]} kept */
function sprinkle(text, extra, p, kept) {
  const parts = sentences(text);
  return parts
    .map((s, i) => {
      if (i === parts.length - 1 || !chance(p)) return s;
      kept.push(pick(extra));
      return endWith(s, ` \u0001${kept.length - 1}\u0001`);
    })
    .join("");
}

/** The shared recipe: swaps, sound changes, stutters, extras, a start and a tail. @param {string} text @param {Vocab} v @param {number} n @param {{ wify?: boolean, nya?: boolean, stutter: number[], startP: number[], tailP: number[] }} o */
function dress(text, v, n, o) {
  // Actions and faces go between the real sentences first, kept aside so the
  // swaps and sound changes below leave them alone.
  const extras = /** @type {string[]} */ ([]);
  let out = n >= 2 ? sprinkle(text, [...v.mid, ...v.faces], n === 2 ? 0.25 : 0.6, extras) : text;
  out = swapWords(out, v.swap, [0, 0.5, 0.8, 1][n]);
  if (o.wify) out = wify(out, [0, 0.5, 0.9, 1][n]);
  if (o.nya) out = nyafy(out, [0, 0.3, 0.6, 1][n]);
  out = words(out, (w) => (/-/.test(w) || !chance(o.stutter[n]) ? w : stutter(w)));
  if (chance(o.startP[n])) {
    const start = pick(v.start);
    const lower = !/[.!?] $/.test(start) && /^\p{Lu}\p{Ll}/u.test(out) && !/^I\b/.test(out);
    out = start + (lower ? out[0].toLowerCase() + out.slice(1) : out);
  }
  if (chance(o.tailP[n])) out = withTail(out, pick(v.tail));
  if (n >= 3 && chance(0.5)) out = withTail(out, ` ${pick(v.mid)}`);
  return out.replace(/\u0001(\d+)\u0001/g, (_, i) => extras[Number(i)] ?? "").replace(/\.{4,}/g, "...");
}

/** @type {Record<Exclude<Mood, "off">, (text: string, lang: Lang, n: number) => string>} */
const STYLES = {
  uwu: (text, lang, n) =>
    dress(text, VOCAB.uwu[lang], n, { wify: true, nya: n >= 3, stutter: [0, 0.05, 0.12, 0.2], startP: [0, 0.1, 0.25, 0.5], tailP: [0, 1, 1, 1] }),

  shy(text, lang, n) {
    // "." trails off, "?" and "!" keep their mark after the dots
    const soft = sentences(text)
      .map((s) => s.replace(/\s*([.!?])[.!?]*(\s*)$/, (m, p, sp) => (p === "." ? `...${sp}` : `...${p}${sp}`)))
      .join("");
    return dress(soft, VOCAB.shy[lang], n, { stutter: [0, 0.12, 0.25, 0.45], startP: [0, 0.4, 0.7, 1], tailP: [0, 0.5, 0.8, 1] });
  },

  neko: (text, lang, n) =>
    dress(text, VOCAB.neko[lang], n, { nya: true, stutter: [0, 0, 0, 0.05], startP: [0, 0.1, 0.3, 0.5], tailP: [0, 1, 1, 1] }),

  tsundere(text, lang, n) {
    const v = VOCAB.tsundere[lang];
    let out = words(text, (w) => (n >= 2 && /^(je|tu|j'|i|you)$/i.test(w) && chance(0.6) ? stutter(w) : w));
    out = dress(out, v, n, { stutter: [0, 0, 0.03, 0.08], startP: [0, 0.5, 1, 1], tailP: [0, 0.5, 1, 1] });
    // light: at least one of the two tags
    if (n === 1 && !v.start.some((s) => out.startsWith(s)) && !v.tail.some((t) => out.endsWith(t.trim()))) out = withTail(out, pick(v.tail));
    if (n >= 3) out = out.replace(/baka/gi, "BAKA");
    return out;
  },

  yandere: (text, lang, n) =>
    dress(text, VOCAB.yandere[lang], n, { stutter: [0, 0, 0.03, 0.08], startP: [0, 0.2, 0.5, 0.8], tailP: [0, 1, 1, 1] }),

  mommy: (text, lang, n) =>
    dress(text, VOCAB.mommy[lang], n, { stutter: [0, 0, 0, 0], startP: [0, 0.3, 0.6, 0.9], tailP: [0, 1, 1, 1] }),
};

// ---------------------------------------------------------------- the message

/** Code, links, mentions, emojis, timestamps and spoiler markers stay as they are. */
const KEEP = /(```[\s\S]*?```|`[^`]*`|https?:\/\/\S+|<[@#:a&!t][^>]*>|:[\w~-]+:|@everyone|@here|\|\|)/g;

/** @param {string} text */
function transform(text) {
  const mood = /** @type {Mood} */ (settings.mood);
  if (mood === "off" || !text.trim() || text.startsWith("/")) return text;
  const style = STYLES[mood];
  const n = Math.round(settings.intensity) || 2;
  // The mood works on the plain text between the kept pieces, which go back in place.
  const kept = /** @type {string[]} */ ([]);
  const plain = text.replace(KEEP, (m) => {
    kept.push(m);
    return `\u0000${kept.length - 1}\u0000`;
  });
  if (!/\p{L}/u.test(plain.replace(/\u0000\d+\u0000/g, ""))) return text;
  const out = style(plain, language(plain.replace(/\u0000\d+\u0000/g, " ")), n);
  return out.replace(/\u0000(\d+)\u0000/g, (_, i) => kept[Number(i)] ?? "");
}

phoenix.messages.onSend((text) => {
  try {
    const out = transform(text);
    return out === text ? undefined : out;
  } catch (err) {
    phoenix.log.warn(`text-moods: ${err}`);
    return undefined;
  }
});

// ---------------------------------------------------------------- the button

const ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#fff" d="M12 21.2l-1.5-1.3C5.4 15.4 2 12.3 2 8.5 2 5.4 4.4 3 7.5 3c1.7 0 3.4.8 4.5 2.1C13.1 3.8 14.8 3 16.5 3 19.6 3 22 5.4 22 8.5c0 3.8-3.4 6.9-8.5 11.4L12 21.2zM8.2 9.4a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zm7.6 0a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zM9 13.6c.7 1 1.8 1.6 3 1.6s2.3-.6 3-1.6l-1-.8c-.5.6-1.2 1-2 1s-1.5-.4-2-1l-1 .8z"/></svg>';

// ARGB as a positive number: Phoenix reads a negative one as transparent.
const ACTIVE = 0xfff08ab8;

const SAMPLE = { fr: "Bonjour, comment ça va ? Moi ça va bien !", en: "Hello, how are you? I'm doing great!" };

// Phones draw no SVG: there it borrows one of Discord's own icons.
const PHONE = phoenix.platform === "android" || phoenix.platform === "ios";

const button = phoenix.ui.addComposerButton({
  icon: PHONE ? "res://ic_mana_paint_palette" : ICON,
  label: "Text mood",
  async onPress() {
    const current = settings.mood;
    const picked = await phoenix.ui.choose({
      title: "Text mood",
      options: MOODS.map((m) => (m.value === current ? `✓ ${m.label}` : m.label)),
    });
    if (picked < 0) return;
    settings.mood = MOODS[picked].value;
    refreshButton();
    if (settings.mood === "off") {
      phoenix.ui.toast("Text mood off");
    } else {
      const lang = settings.language === "en" ? "en" : "fr";
      phoenix.ui.toast(`${MOODS[picked].label}: ${transform(SAMPLE[lang])}`);
    }
  },
});

function refreshButton() {
  const mood = MOODS.find((m) => m.value === settings.mood);
  button.update({
    tint: settings.mood === "off" ? null : ACTIVE,
    label: settings.mood === "off" ? "Text mood" : `Text mood: ${mood?.label}`,
  });
}

refreshButton();

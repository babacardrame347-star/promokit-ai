import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const kinds = ["ad", "social", "product", "video"] as const;
type ContentKind = (typeof kinds)[number];

type GenerationRequest = {
  kind?: ContentKind;
  product?: string;
  audience?: string;
  platform?: string;
  tone?: string;
  language?: string;
};

function makePrompt(input: GenerationRequest) {
  const details = [
    `Produit ou service : ${input.product}`,
    `Public cible : ${input.audience || "grand public"}`,
    `Canal : ${input.platform || "tous canaux"}`,
    `Ton : ${input.tone || "professionnel"}`,
    `Langue de sortie : ${input.language || "français"}`,
  ].join("\n");

  const instructions: Record<ContentKind, string> = {
    ad: "Rédige une publicité persuasive et prête à publier. Structure-la avec un titre accrocheur, un texte concis et un appel à l'action. N'invente pas de chiffres, de garanties ni de caractéristiques.",
    social: "Rédige une publication de réseau social engageante, adaptée au canal indiqué, avec une accroche, un texte clair, un appel à l'action et quelques hashtags pertinents. N'invente pas de faits.",
    product: "Rédige une description produit claire et convaincante, avec un titre, les bénéfices, les détails fournis et un appel à l'action. N'invente pas de caractéristiques.",
    video: "Écris un script publicitaire vidéo de 20 à 30 secondes, découpé en scènes avec indications visuelles, voix/dialogue et appel à l'action final. N'invente pas de faits.",
  };

  return `${instructions[input.kind ?? "ad"]}\n\n${details}`;
}

function makeDemoContent(input: GenerationRequest) {
  const product = input.product?.trim() || "votre offre";
  const audience = input.audience?.trim() || "vous";
  const platform = input.platform?.trim() || "vos réseaux";
  const language = input.language || "Français";

  if (language.toLowerCase().includes("english")) {
    const english: Record<ContentKind, string> = {
      ad: `A better way to discover ${product}\n\nMade for ${audience}, ${product} helps you focus on what matters. Discover a practical solution designed to fit your everyday needs.\n\nReady to get started? Learn more today.`,
      social: `Good things start with the right choice. ✨\n\nMeet ${product}: a thoughtful solution for ${audience}. Tell us what matters most to you!\n\n#SmallBusiness #DiscoverMore #${product.replace(/\W+/g, "")}`,
      product: `${product} — thoughtfully made for ${audience}\n\nDiscover a simple way to bring more value to your day. ${product} is designed with your needs in mind, so you can enjoy a solution that feels right for you.\n\nExplore the details and find out more today.`,
      video: `SCENE 1 — A moment of hesitation (0–5 sec)\nVISUAL: A customer considers their options.\nVOICE-OVER: “Looking for something that works for you?”\n\nSCENE 2 — Meet the solution (5–18 sec)\nVISUAL: ${product} in use.\nVOICE-OVER: “Meet ${product}, created with ${audience} in mind.”\n\nSCENE 3 — Call to action (18–25 sec)\nVISUAL: Brand and product on screen.\nVOICE-OVER: “Discover more today.”`,
    };
    return english[input.kind ?? "ad"];
  }

  const french: Record<ContentKind, string> = {
    ad: `Découvrez ${product}\n\nPensé pour ${audience}, ${product} vous aide à vous concentrer sur l'essentiel. Une solution pratique, adaptée à votre quotidien.\n\nPrêt à vous lancer ? Découvrez l'offre dès aujourd'hui.`,
    social: `Et si vous faisiez le bon choix aujourd'hui ? ✨\n\nDécouvrez ${product}, une solution pensée pour ${audience}. Dites-nous ce qui compte le plus pour vous !\n\n#Entrepreneuriat #Découverte #${product.replace(/\W+/g, "")}`,
    product: `${product} — pensé pour ${audience}\n\nDécouvrez une façon simple d'apporter plus de valeur à votre quotidien. ${product} est conçu autour de vos besoins pour vous offrir une solution qui vous correspond.\n\nExplorez les détails et découvrez l'offre dès aujourd'hui.`,
    video: `SCÈNE 1 — Le besoin (0–5 s)\nIMAGE : Une personne compare plusieurs options.\nVOIX OFF : « Vous cherchez une solution qui vous ressemble ? »\n\nSCÈNE 2 — La découverte (5–18 s)\nIMAGE : ${product} en situation réelle.\nVOIX OFF : « Découvrez ${product}, pensé pour ${audience}. »\n\nSCÈNE 3 — L'action (18–25 s)\nIMAGE : Produit et marque à l'écran.\nVOIX OFF : « Faites le premier pas. Découvrez notre offre dès maintenant. »`,
  };
  void platform;
  return french[input.kind ?? "ad"];
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "La requête est invalide." }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "La requête est invalide." }, { status: 400 });
  }
  const input = body as GenerationRequest;

  if (!input.kind || !kinds.includes(input.kind)) {
    return NextResponse.json({ error: "Choisissez un type de contenu valide." }, { status: 400 });
  }
  if (typeof input.product !== "string" || input.product.trim().length < 2 || input.product.length > 300) {
    return NextResponse.json({ error: "Décrivez votre produit ou service (2 à 300 caractères)." }, { status: 400 });
  }
  for (const [field, value, maxLength] of [
    ["audience", input.audience, 160],
    ["platform", input.platform, 40],
    ["tone", input.tone, 40],
    ["language", input.language, 40],
  ] as const) {
    if (value !== undefined && (typeof value !== "string" || value.length > maxLength)) {
      return NextResponse.json({ error: `Le champ ${field} est invalide.` }, { status: 400 });
    }
  }

  const apiKey = process.env.OPENAI_API_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const accessToken = request.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!apiKey || !supabaseUrl || !supabaseAnonKey) {
    return NextResponse.json({ content: makeDemoContent(input), mode: "demo" });
  }

  try {
    if (!accessToken) {
      return NextResponse.json({ error: "Connectez-vous pour utiliser la génération IA." }, { status: 401 });
    }
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser(accessToken);
    if (authError || !authData.user) {
      return NextResponse.json({ error: "Votre session a expiré. Reconnectez-vous." }, { status: 401 });
    }

    const { data: usage, error: usageError } = await userClient.rpc("reserve_generation");
    if (usageError) {
      console.error("Could not reserve generation quota", usageError);
      return NextResponse.json({ error: "Le quota n'est pas disponible. Vérifiez la migration Supabase." }, { status: 503 });
    }
    const reservation = Array.isArray(usage) ? usage[0] : usage;
    if (!reservation?.allowed) {
      return NextResponse.json({ error: "Votre quota mensuel est atteint. Consultez les offres pour continuer." }, { status: 429 });
    }

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        messages: [{ role: "user", content: makePrompt(input) }],
        temperature: 0.8,
      }),
      signal: AbortSignal.timeout(35_000),
    });

    if (!response.ok) {
      console.error("AI provider returned an error", response.status);
      return NextResponse.json({ error: "Le service IA est indisponible. Réessayez dans quelques instants." }, { status: 502 });
    }

    const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const content = data.choices?.[0]?.message?.content?.trim();
    if (!content) {
      return NextResponse.json({ error: "Le service IA n'a pas renvoyé de contenu." }, { status: 502 });
    }
    return NextResponse.json({ content, mode: "ai" });
  } catch (error) {
    console.error("AI generation request failed", error);
    return NextResponse.json({ error: "Impossible de joindre le service IA. Vérifiez la configuration et réessayez." }, { status: 502 });
  }
}

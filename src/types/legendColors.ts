export const vinsBlancs = {
    GrandCru: '#FFEB00', // hsl(52°, 100%, 50%) — vivid, bright yellow; striking and luminous for top-tier Grand Cru
    PremierCru: '#FFF27F', // hsl(52°, 90%, 75%) — softer, warm yellow; refined but still clearly golden
    Village: '#FFF9CC' // hsl(52°, 80%, 90%) — pale, delicate yellow; subtle and gentle for background village areas
};

export const vinsRouges = {
    GrandCru: '#ef4865',
    PremierCru: '#c475b0',
    Village: '#fb766d',
    MixedPremierCru: '#8a3dbb',
    MixedVillage: '#e84c4f'
}

const vinAligote = '#c8cde9';

export const bordeauxLevelColors = {
    Regional: '#F6D6D9',
    Subregional: '#DF9AA7',
    Communal: '#B95673',
    GrandCru: '#7B1E3C',
};

export const grandCruVarietalColors = {
    Chardonnay: vinsBlancs.GrandCru,
    PinotNoir: vinsRouges.GrandCru,
    Aligote: vinAligote
}

export const premierCruVarietalColors = {
    Chardonnay: vinsBlancs.PremierCru,
    PinotNoir: vinsRouges.PremierCru,
    Mixed: vinsRouges.MixedPremierCru,
    Aligote: vinAligote
}

export const villageVarietalColors = {
    Chardonnay: vinsBlancs.Village,
    PinotNoir: vinsRouges.Village,
    Mixed: vinsRouges.MixedVillage,
    Aligote: vinAligote
}


// Fixed village colors keep nearby crus distinct across pans and zooms.
export const champagneCruColors: Record<string, string> = {
    "Ambonnay": "#F1F19D",
    "Avenay-Val-d'Or": "#9DC7F1",
    "Avize": "#5FBAD8",
    "Ay": "#D85F5F",
    "Beaumont-sur-Vesle": "#C38BD5",
    "Bergères-lès-Vertus": "#F19DB2",
    "Bezannes": "#8B9DD5",
    "Billy-le-Grand": "#F19D9D",
    "Bisseuil": "#D5B08B",
    "Bouzy": "#5F7DD8",
    "Chamery": "#F1B29D",
    "Champillon": "#D5D58B",
    "Chigny-lès-Roses": "#9DF19D",
    "Chouilly": "#F19DF1",
    "Coligny": "#9D9DF1",
    "Cormontreuil": "#D58BB0",
    "Coulommes-la-Montagne": "#DCF19D",
    "Cramant": "#D8BA5F",
    "Cuis": "#D85F9C",
    "Cumières": "#D58BC3",
    "Dizy": "#8B8BD5",
    "Grauves": "#C7F19D",
    "Hautvillers": "#5FD8BA",
    "Jouy-lès-Reims": "#DC9DF1",
    "Le Mesnil-sur-Oger": "#9C5FD8",
    "Les Mesneux": "#9DDCF1",
    "Louvois": "#D85F7D",
    "Ludes": "#D58B8B",
    "Mailly-Champagne": "#5FD8D8",
    "Mareuil-sur-Ay": "#9DD58B",
    "Montbré": "#F1DC9D",
    "Mutigny": "#BA5FD8",
    "Oger": "#5FD85F",
    "Oiry": "#B08BD5",
    "Pargny-lès-Reims": "#5F9CD8",
    "Pierry": "#5F5FD8",
    "Puisieulx": "#9D8BD5",
    "Rilly-la-Montagne": "#B29DF1",
    "Sacy": "#D87D5F",
    "Sermiers": "#7D5FD8",
    "Sillery": "#D89C5F",
    "Taissy": "#8BC3D5",
    "Tauxières": "#F19DC7",
    "Tours-sur-Marne": "#8BD5C3",
    "Trois-Puits": "#5FD89C",
    "Trépail": "#9CD85F",
    "Vaudemanges": "#8BD59D",
    "Vertus": "#9DF1F1",
    "Verzenay": "#5FD87D",
    "Verzy": "#9DF1C7",
    "Villedommange": "#8BD5B0",
    "Villeneuve-Renneville": "#F1C79D",
    "Villers-Allerand": "#D8D85F",
    "Villers-Marmery": "#D85FBA",
    "Villers-aux-Nœuds": "#B0D58B",
    "Voipreux": "#BAD85F",
    "Vrigny": "#7DD85F",
    "Écueil": "#D85FD8",
    "Étréchy": "#9DF1B2",
};

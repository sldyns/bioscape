import { chapters } from "./chapters.js";

// A variant changes the specimen or view on a card. Details remain addressable
// in search and in the model, without becoming siblings in the main grid.
const related = {
  nucleus: {
    variants:
      "plantNucleus yeastNucleus neuronNucleus muscleFibreNuclei paraMacro paraMicro",
    details:
      "envelope outerNuclear innerNuclear nuclearPores nucleolus yeastNuclearEnvelope yeastNuclearPores yeastNucleolus paraMacroEnvelope paraMacroPores paraMacroNucleoli paraMicroEnvelope paraMicroPores",
  },
  chromatin: {
    variants: "yeastChromatin paraMacroChromatin paraMicroChromatin",
  },
  nucleosome: { details: "histones" },
  dna: { variants: "bacterialDNA" },
  nucleoid: { details: "nucleoidProteins" },
  mitochondria: {
    variants: "plantMitochondria yeastMito paraMito muscleFibreMitochondria",
    details:
      "mitoOuter mitoInner cristae cristaJunction cristaRim matrix plantMatrix mitoDNA",
  },
  atpSynthase: { variants: "bacterialATPase" },
  peroxisome: {
    details: "peroxisomalMembrane oxidativeEnzymes catalase acylCoAOxidase",
  },
  membrane: {
    variants:
      "plantMembrane yeastMembrane erythrocyteMembrane bacterialMembrane muscleFibreSarcolemma",
    details: "glycans",
  },
  cellWall: {
    variants: "yeastWall peptidoglycan",
    details: "cellulose glucanChain wallMatrix yeastGlucan yeastMannan",
  },
  membraneProteins: { details: "plasmaPump plantAquaporin" },
  cytoplasm: {
    variants: "bacterialCytoplasm",
    details:
      "cytosol plantCytoplasm waterIons erythrocyteCytosol cytosolicEnzyme",
  },
  vacuole: {
    variants: "yeastVacuole",
    details: "tonoplast vacuolarPump cellSap",
  },
  paraContractile: { details: "paraRadial" },
  ribosomes: {
    variants: "plantRibosome bacterialRibosome",
    details:
      "largeSubunit smallSubunit boundRibosomes plant60S plant40S bacterial50S bacterial30S",
  },
  roughER: {
    variants: "smoothER plantER yeastER",
    details: "erCisternae erTubules plantCisternae",
  },
  golgi: { variants: "plantGolgi", details: "golgiCisternae" },
  vesicles: { details: "vesicleMembrane cargo" },
  chloroplast: { details: "chloroplastEnvelope stroma plastidDNA" },
  thylakoids: { details: "granum stromaLamella" },
  plasmodesmata: { details: "pdMembrane pdDesmotubule" },
  microtubules: { details: "tubulinDimer" },
  intermediate: { details: "intermediateTetramer" },
  paraCilia: { details: "paraAxoneme rodConnectingCilium" },
  flagellum: {
    details:
      "flagellarFilament flagellarHook flagellarMotor motorRotor motorBushing motorStator",
  },
  neuronMyelin: { details: "neuronNodes" },
  muscleFibreSR: { details: "muscleFibreTriads" },
  lysosome: { details: "lysosomalMembrane lysosomalPump hydrolases recycling" },
  centrosome: { details: "centrioles triplets pcm" },
  yeastBud: { details: "yeastSeptum" },
  bacterialEnvelope: { details: "bacterialOuter lps porin" },
  pili: { details: "pilusRod pilusTip" },
  phageHead: { details: "phageCapsomers" },
  phageTail: { details: "phageSheath phageTube phageBaseplate phageFibers" },
  rodOuterSegment: { details: "rodDiscs" },
  paramecium: { details: "paraSurface paraTrichocysts" },
  phage: { details: "phageGenome" },
  neuron: { details: "neuronSoma" },
  rodPhotoreceptor: { details: "rodInnerSegment" },
};
const syllabus = {
  specimens: {
    question: {
      zh: "哪些结构能帮你区分不同的细胞？",
      en: "Which structures distinguish one cell from another?",
    },
    route: "cell plant bacterium yeast",
    processes: "differentiation",
  },
  membranes: {
    question: {
      zh: "水和离子如何穿过膜？",
      en: "How do water and ions cross a membrane?",
    },
    route: "bilayer membraneProteins activeTransport osmoticBalance",
    processes:
      "diffusion activeTransport osmoticBalance plasmolysis contractileVacuole yeastOsmoregulation signalTransduction",
  },
  genome: {
    question: {
      zh: "DNA 如何收纳，又怎样被读取？",
      en: "How is DNA packed and read?",
    },
    route: "dna nucleosome chromatinAccess transcription",
    processes:
      "replication dnaRepair chromatinAccess tad transcription promoterRegulation enhancerRegulation plantGenome plantRdDM rnaProcessing alternativeSplicing rnaSilencing lacOperon trpOperon yeastGal bacterialRepair",
  },
  proteins: {
    question: {
      zh: "新合成的蛋白质怎样到达目的地？",
      en: "Where does a newly made protein go?",
    },
    route: "ribosomes translation proteinFolding secretion",
    processes:
      "translation bacterialExpression proteinFolding secretion nuclearTransport organelleImport proteasome motorTransport",
  },
  energy: {
    question: {
      zh: "线粒体内膜的形状与供能有什么关系？",
      en: "How does the shape of the inner membrane support ATP production?",
    },
    route: "mitochondria cristae atpSynthase respiration",
    processes:
      "glycolysis respiration adenineExchange yeastFermentation bacterialEnergetics nitrogenFixation",
  },
  plants: {
    question: {
      zh: "从类囊体到基质，光能怎样被利用？",
      en: "How is light energy used in the chloroplast?",
    },
    route: "chloroplast thylakoids rubisco photosynthesis",
    processes:
      "photosynthesis photorespiration c4cam stomata chloroplastMovement auxin plantDefense plantLongDistanceTransport plantTransport plasmodesmata cellWallGrowth doubleFertilization",
  },
  division: {
    question: {
      zh: "细胞怎样把遗传物质分给子代？",
      en: "How is genetic material passed on to daughter cells?",
    },
    route: "centrosome mitosis meiosis yeastBudding",
    processes:
      "mitosis meiosis plantDivision bacterialDivision yeastBudding yeastMating yeastSporulation parameciumDivision parameciumConjugation fungalHyphae apoptosis",
  },
  motion: {
    question: {
      zh: "纤毛的内部结构怎样产生弯曲？",
      en: "What makes a cilium bend?",
    },
    route: "microtubules paraAxoneme ciliaryMotion flagellum",
    processes: "ciliaryMotion chemotaxis",
  },
  neuro: {
    question: {
      zh: "电信号如何传播，肌纤维如何收缩？",
      en: "How do impulses travel and muscle fibres contract?",
    },
    route: "actionPotential saltatoryConduction excitationContraction muscle",
    processes:
      "actionPotential saltatoryConduction synapse excitationContraction muscle",
  },
  vision: {
    question: {
      zh: "光照如何改变视杆细胞的输出？",
      en: "How does light change the output of a rod cell?",
    },
    route: "rodDiscs rodRhodopsin phototransduction rodRibbonTransmission",
    processes: "phototransduction rodRibbonTransmission rodDiscRenewal",
  },
  turnover: {
    question: {
      zh: "细胞如何分解并回收内部物质？",
      en: "How does a cell break down and recycle its contents?",
    },
    route: "endocytosis lysosome hydrolases autophagy",
    processes: "endocytosis autophagy parameciumFeeding",
  },
  microbes: {
    question: {
      zh: "噬菌体与宿主在哪些地方接触？",
      en: "Where does a phage meet its host?",
    },
    route: "bacterialEnvelope phageFibers phageBaseplate infection",
    processes:
      "infection phageLytic phageLysogenic phageAssembly phagePackaging transduction crispr conjugation transformation twoComponent quorumSensing bacterialCellWall bacterialSporulation biofilm bacterialPhotosynthesis immuneResponse",
  },
};
const ids = (text) => (text ? text.split(" ") : []);
export const topics = chapters
  .flatMap((chapter) => chapter.topics)
  .map((subject) => {
    const { question, route, processes } = syllabus[subject.id];
    const concepts = subject.main.map((id) => {
      const { variants, details } = related[id] || {};
      return { id, variants: [id, ...ids(variants)], details: ids(details) };
    });
    return {
      ...subject,
      question,
      route: ids(route),
      processes: ids(processes),
      concepts,
      structures: concepts.flatMap((c) => [...c.variants, ...c.details]),
    };
  });
export { chapters };

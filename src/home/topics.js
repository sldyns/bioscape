// An entry has a single shelf, even if it has several specimen paths.
// The observation sequence is editorial. It does not imply causal continuity.
const ids = (text) => text.trim().split(/\s+/);
function topic(
  id,
  zh,
  en,
  questionZh,
  questionEn,
  route,
  structures,
  processes,
) {
  return {
    id,
    title: { zh, en },
    question: { zh: questionZh, en: questionEn },
    route: ids(route),
    structures: ids(structures),
    processes: ids(processes),
  };
}

export const topics = [
  topic(
    "specimens",
    "细胞与生物类群",
    "Cells & organisms",
    "哪些结构能帮你区分不同的细胞？",
    "Which structures distinguish one cell from another?",
    "cell plant bacterium yeast",
    "cell plant bacterium yeast paramecium phage erythrocyte neuron muscleFibre rodPhotoreceptor",
    "differentiation",
  ),
  topic(
    "membranes",
    "细胞膜与稳态",
    "Membranes & balance",
    "水和离子如何穿过膜？",
    "How do water and ions cross a membrane?",
    "bilayer membraneProteins activeTransport osmoticBalance",
    `membrane bilayer membraneProteins glycans cytoplasm cytosol waterIons
    erythrocyteMembrane erythrocyteCytosol plantMembrane plasmaPump plantAquaporin
    vacuole tonoplast vacuolarPump cellSap yeastMembrane yeastVacuole
    paraSurface paraContractile paraRadial`,
    "diffusion activeTransport osmoticBalance plasmolysis contractileVacuole yeastOsmoregulation signalTransduction",
  ),
  topic(
    "genome",
    "遗传与基因调控",
    "Genomes & regulation",
    "DNA 如何收纳，又怎样被读取？",
    "How is DNA packed and read?",
    "dna nucleosome chromatinAccess transcription",
    `nucleus envelope outerNuclear innerNuclear nuclearPores chromatin nucleosome histones dna nucleolus
    plantNucleus nucleoid bacterialDNA nucleoidProteins plasmids yeastNucleus yeastNuclearEnvelope
    yeastNuclearPores yeastChromatin yeastNucleolus paraMacro paraMacroEnvelope paraMacroPores
    paraMacroChromatin paraMacroNucleoli paraMicro paraMicroEnvelope paraMicroPores paraMicroChromatin`,
    `replication dnaRepair chromatinAccess tad transcription promoterRegulation enhancerRegulation
    plantGenome plantRdDM rnaProcessing alternativeSplicing rnaSilencing lacOperon trpOperon yeastGal bacterialRepair`,
  ),
  topic(
    "proteins",
    "蛋白质合成与运输",
    "Protein synthesis & sorting",
    "新合成的蛋白质怎样到达目的地？",
    "Where does a newly made protein go?",
    "ribosomes translation proteinFolding secretion",
    `ribosomes largeSubunit smallSubunit mrna trna roughER erCisternae boundRibosomes smoothER erTubules
    golgi golgiCisternae vesicles vesicleMembrane cargo plantER plantCisternae plantRibosome plant60S plant40S
    plantGolgi yeastER bacterialRibosome bacterial50S bacterial30S`,
    "translation bacterialExpression proteinFolding secretion nuclearTransport organelleImport proteasome motorTransport",
  ),
  topic(
    "energy",
    "能量与代谢",
    "Energy & metabolism",
    "线粒体内膜的形状与供能有什么关系？",
    "How does the shape of the inner membrane support ATP production?",
    "mitochondria cristae atpSynthase respiration",
    `mitochondria mitoOuter mitoInner cristae cristaJunction cristaRim atpSynthase matrix mitoDNA cytosolicEnzyme
    plantMitochondria plantMatrix yeastMito paraMito muscleFibreMitochondria bacterialATPase peroxisome
    peroxisomalMembrane oxidativeEnzymes catalase acylCoAOxidase`,
    "glycolysis respiration adenineExchange yeastFermentation bacterialEnergetics nitrogenFixation",
  ),
  topic(
    "plants",
    "植物与光合作用",
    "Plants & photosynthesis",
    "从类囊体到基质，光能怎样被利用？",
    "How is light energy used in the chloroplast?",
    "chloroplast thylakoids rubisco photosynthesis",
    `chloroplast chloroplastEnvelope thylakoids granum stromaLamella stroma plastidDNA rubisco
    cellWall cellulose glucanChain wallMatrix plasmodesmata pdMembrane pdDesmotubule plantCytoplasm`,
    `photosynthesis photorespiration c4cam stomata chloroplastMovement auxin plantDefense
    plantLongDistanceTransport plantTransport plasmodesmata cellWallGrowth doubleFertilization`,
  ),
  topic(
    "division",
    "生长、分裂与繁殖",
    "Growth & reproduction",
    "细胞怎样把遗传物质分给子代？",
    "How is genetic material passed on to daughter cells?",
    "centrosome mitosis meiosis yeastBudding",
    "centrosome centrioles triplets pcm yeastBud yeastSeptum yeastWall yeastGlucan yeastMannan",
    `mitosis meiosis plantDivision bacterialDivision yeastBudding yeastMating yeastSporulation
    parameciumDivision parameciumConjugation fungalHyphae apoptosis`,
  ),
  topic(
    "motion",
    "骨架与细胞运动",
    "Cytoskeleton & motion",
    "纤毛的内部结构怎样产生弯曲？",
    "What makes a cilium bend?",
    "microtubules paraAxoneme ciliaryMotion flagellum",
    `cytoskeleton microtubules tubulinDimer actin intermediate intermediateTetramer paraCilia paraAxoneme
    flagellum flagellarFilament flagellarHook flagellarMotor motorRotor motorBushing motorStator`,
    "ciliaryMotion chemotaxis",
  ),
  topic(
    "neuro",
    "神经与肌肉",
    "Nerves & muscles",
    "电信号如何传播，肌纤维如何收缩？",
    "How do impulses travel and muscle fibres contract?",
    "actionPotential saltatoryConduction excitationContraction muscle",
    `neuronSoma neuronNucleus neuronDendrites neuronAxon neuronMyelin neuronNodes neuronTerminals
    muscleFibreSarcolemma muscleFibreNuclei muscleFibreMyofibrils muscleFibreSarcomere muscleFibreSR muscleFibreTriads`,
    "actionPotential saltatoryConduction synapse excitationContraction muscle",
  ),
  topic(
    "vision",
    "视觉与感光",
    "Vision & light sensing",
    "光照如何改变视杆细胞的输出？",
    "How does light change the output of a rod cell?",
    "rodDiscs rodRhodopsin phototransduction rodRibbonTransmission",
    "rodOuterSegment rodDiscs rodConnectingCilium rodInnerSegment rodSpherule rodRhodopsin",
    "phototransduction rodRibbonTransmission rodDiscRenewal",
  ),
  topic(
    "turnover",
    "摄取与回收",
    "Uptake & recycling",
    "细胞如何分解并回收内部物质？",
    "How does a cell break down and recycle its contents?",
    "endocytosis lysosome hydrolases autophagy",
    "lysosome lysosomalMembrane lysosomalPump hydrolases recycling paraOral paraFood paraTrichocysts",
    "endocytosis autophagy parameciumFeeding",
  ),
  topic(
    "microbes",
    "细菌与噬菌体",
    "Bacteria & phages",
    "噬菌体与宿主在哪些地方接触？",
    "Where does a phage meet its host?",
    "bacterialEnvelope phageFibers phageBaseplate infection",
    `bacterialEnvelope bacterialOuter lps porin peptidoglycan bacterialMembrane bacterialCytoplasm
    pili pilusRod pilusTip phageHead phageCapsomers phageGenome phageTail phageSheath phageTube phageBaseplate phageFibers`,
    `infection phageLytic phageLysogenic phageAssembly phagePackaging transduction crispr
    conjugation transformation twoComponent quorumSensing bacterialCellWall bacterialSporulation
    biofilm bacterialPhotosynthesis immuneResponse`,
  ),
];

// One syllabus for the homepage, the atlas and its topic selector.
function chapter(zh, en, image, members) {
  return {
    title: { zh, en },
    image,
    topics: ids(members).map((id) => topics.find((t) => t.id === id)),
  };
}
export const chapters = [
  chapter(
    "细胞与稳态",
    "Cells & balance",
    "home/models/cell.webp",
    "specimens membranes turnover",
  ),
  chapter(
    "遗传与延续",
    "Genes & reproduction",
    "atlas/structures/nucleosome.webp",
    "genome proteins division",
  ),
  chapter(
    "代谢与环境",
    "Metabolism & environment",
    "atlas/structures/mitochondria.webp",
    "energy plants microbes",
  ),
  chapter(
    "运动与感知",
    "Movement & senses",
    "home/models/neuron.webp",
    "motion neuro vision",
  ),
];

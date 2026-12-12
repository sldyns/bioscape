// The homepage needs only topic names and primary IDs. Load paths and details with the atlas.
function topic(id, zh, en, main) {
  return { id, title: { zh, en }, main: main.split(" ") };
}
const subjects = [
  topic(
    "specimens",
    "细胞与生物类群",
    "Cells & organisms",
    "cell plant bacterium yeast paramecium phage erythrocyte neuron muscleFibre rodPhotoreceptor",
  ),
  topic(
    "membranes",
    "细胞边界与稳态",
    "Cell boundaries & balance",
    "membrane cellWall bilayer membraneProteins cytoplasm vacuole paraContractile",
  ),
  topic(
    "genome",
    "遗传与基因调控",
    "Genomes & regulation",
    "nucleus chromatin nucleosome dna nucleoid plasmids",
  ),
  topic(
    "proteins",
    "蛋白质合成与运输",
    "Protein synthesis & sorting",
    "ribosomes roughER golgi vesicles mrna trna",
  ),
  topic(
    "energy",
    "能量与代谢",
    "Energy & metabolism",
    "mitochondria atpSynthase peroxisome",
  ),
  topic(
    "plants",
    "植物与光合作用",
    "Plants & photosynthesis",
    "chloroplast thylakoids rubisco plasmodesmata",
  ),
  topic(
    "division",
    "生长、分裂与繁殖",
    "Growth & reproduction",
    "centrosome yeastBud",
  ),
  topic(
    "motion",
    "骨架与细胞运动",
    "Cytoskeleton & motion",
    "cytoskeleton microtubules actin intermediate paraCilia flagellum",
  ),
  topic(
    "neuro",
    "神经与肌肉",
    "Nerves & muscles",
    "neuronDendrites neuronAxon neuronMyelin neuronTerminals muscleFibreMyofibrils muscleFibreSarcomere muscleFibreSR",
  ),
  topic(
    "vision",
    "视觉与感光",
    "Vision & light sensing",
    "rodOuterSegment rodRhodopsin rodSpherule",
  ),
  topic(
    "turnover",
    "摄取与回收",
    "Uptake & recycling",
    "lysosome paraOral paraFood",
  ),
  topic(
    "microbes",
    "细菌与噬菌体",
    "Bacteria & phages",
    "bacterialEnvelope pili phageHead phageTail",
  ),
];
export const coreStructureCount = subjects.reduce(
  (sum, t) => sum + (t.id === "specimens" ? 0 : t.main.length),
  0,
);

// Only unfiltered structure grids have a predictable first row. Never infer
// a poster from an untrusted query value, a search or a specimen selection.
export function firstStructures(hash, width) {
  const params = new URLSearchParams(hash.split("?")[1]);
  if (
    params.get("type") !== "structure" ||
    params.get("q") ||
    params.get("root")
  )
    return [];
  const topic = params.get("topic");
  const group = subjects.find(
    (t) =>
      t.id !== "specimens" && (!topic || topic === "all" || t.id === topic),
  );
  return group?.main.slice(0, width <= 700 ? 2 : 3) ?? [];
}

// One syllabus for the homepage, the atlas and its topic selector.
function chapter(zh, en, image, members) {
  return {
    title: { zh, en },
    image,
    topics: members.split(" ").map((id) => subjects.find((t) => t.id === id)),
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

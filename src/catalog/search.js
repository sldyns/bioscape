// Keep charge signs and reaction arrows while accepting subscripts and unaccented input.
export function normalizeSearch(text) {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

// Search vocabulary only. A synonym does not create a specimen, a model part
// or a relationship. Parent aliases are inherited only along the current path.
const aliases = {
  cell: "动物细胞 animal cell",
  plant: "植物细胞 叶肉细胞 plant cell mesophyll",
  bacterium: "细菌 原核细胞 bacteria prokaryote",
  yeast:
    "真菌 酵母 酿酒酵母 fungi fungus budding yeast Saccharomyces cerevisiae",
  paramecium: "原生生物 纤毛虫 protist ciliate",
  phage: "病毒 噬菌体 phage bacteriophages virus",
  erythrocyte: "红血球 红细胞 血细胞 red blood cell RBC erythrocytes",
  erythrocyteCytosol: "血红蛋白 hemoglobin haemoglobin Hb",
  neuron: "神经细胞 神经元 nerve cell neurons",
  neuronNodes: "兰氏结 郎飞结 nodes of Ranvier",
  muscleFibre: "肌细胞 骨骼肌细胞 肌纤维 muscle cell muscle fiber myofiber",
  muscleFibreSR: "肌质网 SR sarcoplasmic reticulum",
  muscleFibreTriads: "横管 横小管 T小管 T-tubule transverse tubule",
  rodPhotoreceptor:
    "视杆细胞 视网膜 杆状细胞 感光细胞 视觉 retina rod cell photoreceptors",
  rodRhodopsin: "视紫质 rhodopsin",
  mitochondria: "mitochondria",
  plantMitochondria: "mitochondria",
  yeastMito: "mitochondria",
  paraMito: "mitochondria",
  roughER: "粗糙内质网 粗面内质网 ER RER rough ER",
  smoothER: "滑面内质网 光滑内质网 ER SER smooth ER",
  plantER: "ER",
  yeastER: "ER",
  dna: "脱氧核糖核酸 deoxyribonucleic acid",
  mitoDNA: "线粒体基因组 mtDNA",
  plastidDNA: "质体基因组 cpDNA",
  mrna: "信使RNA 信使核糖核酸 messenger RNA",
  trna: "转运RNA 转运核糖核酸 transfer RNA",
  atpSynthase: "ATP合成酶 三磷酸腺苷合酶 ATP synthase",
  bacterialATPase: "ATP合成酶 ATP synthase",
  rubisco: "核酮糖二磷酸羧化酶 ribulose bisphosphate carboxylase oxygenase",
  catalase: "过氧化氢酶 catalase H2O2",
  acylCoAOxidase: "脂酰CoA氧化酶 acyl CoA oxidase",
  replication: "DNA复制 DNA replication",
  dnaRepair: "DNA修复 DNA repair NER",
  transcription: "RNA合成 RNA synthesis",
  translation: "蛋白质合成 protein synthesis",
  respiration:
    "细胞呼吸 氧化磷酸化 ATP合成 ATP合酶 ATP synthase cellular respiration oxidative phosphorylation electron transport chain",
  bacterialEnergetics: "细菌呼吸 ATP合成 ATP合酶 ATP synthesis ATP synthase",
  activeTransport: "钠钾泵 钠钾ATP酶 Na+/K+ ATPase sodium potassium pump",
  osmoticBalance: "渗透作用 osmosis RBC",
  muscle: "肌肉收缩 骨骼肌收缩 肌丝滑行 muscle contraction sliding filament",
  saltatoryConduction:
    "兰氏结 郎飞结 髓鞘 有髓神经 跳跃传导 动作电位再生 nodes of Ranvier myelin",
  excitationContraction:
    "骨骼肌兴奋收缩耦联 兴奋收缩偶联 三联体 横管 T小管 肌肉收缩 CaV1.1 RyR1 SERCA triad excitation-contraction coupling",
  phototransduction: "视觉 光信号转导 vision visual transduction",
  synapse: "神经递质 突触传递 neurotransmitter",
  apoptosis: "程序性细胞死亡 programmed cell death",
};

export function searchAliases(id) {
  return Object.hasOwn(aliases, id) ? aliases[id] : "";
}

export function indexSearchText(...strings) {
  const text = normalizeSearch(strings.join(" ")).replace(/−/g, "-");
  // A short abbreviation such as ER should not hit "water" or "carrier".
  const words = new Set();
  for (const [symbol, word] of text.matchAll(
    /([a-z0-9]+)(?:[+-](?![a-z0-9]))?/g,
  )) {
    words.add(word);
    words.add(symbol);
  }
  return { text, words };
}

export function searchTerms(rawQuery = "") {
  // Treat changes of script as optional spaces, even when the specimen and
  // structure occupy different fields. Preserve charges and reaction arrows.
  const query = normalizeSearch(rawQuery)
    .replace(/−/g, "-")
    .replace(/([a-z0-9+-])(?=\p{Script=Han})/gu, "$1 ")
    .replace(/(\p{Script=Han})(?=[a-z0-9])/gu, "$1 ");
  return query ? query.split(/\s+/) : [];
}

export function matchesSearch(index, rawQuery) {
  const terms = Array.isArray(rawQuery) ? rawQuery : searchTerms(rawQuery);
  return terms.every((term) =>
    /^(?:[a-z0-9]{1,3}|[a-z0-9]+[+-])$/.test(term)
      ? index.words.has(term)
      : index.text.includes(term),
  );
}

export const entries = [
  {
    id: "actionPotential",
    module: "./modules/neurons/actionPotentialProcess.js",
    roots: ["cell"],
    title: { zh: "动作电位传播", en: "Action potential propagation" },
    summary: {
      zh: "无髓神经元轴突：钠、钾通道逐段再生电信号。",
      en: "Unmyelinated neuronal axon: sodium and potassium channels regenerate an electrical signal.",
    },
    color: "#699b92",
    category: "signaling",
    thumbnail: "/process-thumbnails/actionPotential.svg",
  },
  {
    id: "synapse",
    module: "./modules/neurons/synapseProcess.js",
    roots: ["cell"],
    title: { zh: "谷氨酸突触传递", en: "Glutamatergic synaptic transmission" },
    summary: {
      zh: "中枢兴奋性突触：钙触发膜融合、受体响应与递质清除。",
      en: "Central excitatory synapse: calcium-triggered fusion, receptor response and transmitter clearance.",
    },
    color: "#ad8b74",
    category: "signaling",
    thumbnail: "/process-thumbnails/synapse.svg",
  },
  {
    id: "muscle",
    module: "./modules/neurons/muscleProcess.js",
    roots: ["cell"],
    title: { zh: "骨骼肌滑动肌丝", en: "Skeletal muscle sliding filaments" },
    summary: {
      zh: "专门化骨骼肌：Ca²⁺ 调控横桥，ATP 驱动肌节缩短。",
      en: "Specialized skeletal muscle: calcium regulates cross-bridges and ATP drives sarcomere shortening.",
    },
    color: "#aa8693",
    category: "signaling",
    thumbnail: "/process-thumbnails/muscle.svg",
  },
  {
    id: "saltatoryConduction",
    module: "./modules/neurons/saltatoryConductionProcess.js",
    roots: ["neuron"],
    title: { zh: "跳跃式传导", en: "Saltatory conduction" },
    summary: {
      zh: "沿有髓轴突观察局部电流如何使下一个郎飞结达到阈值。",
      en: "Follow local current along a myelinated axon as it brings the next node of Ranvier to threshold.",
    },
    color: "#7d91b3",
    category: "signaling",
    thumbnail: "/process-thumbnails/saltatoryConduction.svg",
  },
  {
    id: "excitationContraction",
    module: "./modules/neurons/excitationContractionProcess.js",
    roots: ["muscleFibre"],
    title: {
      zh: "骨骼肌兴奋–收缩耦联",
      en: "Skeletal muscle excitation–contraction coupling",
    },
    summary: {
      zh: "动作电位沿横小管深入肌纤维，肌浆网释放和回收 Ca²⁺，调节肌节收缩与舒张。",
      en: "An action potential enters the T-tubule. Calcium release and uptake by the sarcoplasmic reticulum regulate contraction and relaxation.",
    },
    color: "#8ea9a1",
    category: "signaling",
    thumbnail: "/process-thumbnails/excitationContraction.svg",
  },

  {
    id: "ciliaryMotion",
    module: "./modules/neurons/ciliaryMotionProcess.js",
    roots: ["paramecium"],
    title: { zh: "纤毛的滑动与弯曲", en: "Ciliary sliding and bending" },
    summary: {
      zh: "草履虫 9+2 轴丝：动力蛋白使受约束的滑动转为弯曲。",
      en: "Paramecium 9+2 axoneme: dynein turns constrained sliding into bending.",
    },
    color: "#7b9f94",
    category: "transport",
    thumbnail: "/process-thumbnails/ciliaryMotion.svg",
  },
];

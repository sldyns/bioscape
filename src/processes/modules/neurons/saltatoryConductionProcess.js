import { bilingual as b, clamp, sceneKit, THREE } from "../../kit.js";
import { anatomy, nodes, point } from "./saltatoryConductionAnatomy.js";
import { drivingSignals } from "./saltatoryConductionSignals.js";

function stage(at, title, description, lossTitle, lossDescription) {
  return {
    at,
    title,
    description,
    conditionCopy: [
      {
        when: { myelin: "loss" },
        title: lossTitle,
        description: lossDescription,
      },
    ],
  };
}

const stages = [
  stage(
    0,
    b("同一条轴突，三处郎飞结", "One axon, three nodes"),
    b(
      "从左下沿剖面看，轴浆穿过整段轴突。多层胶质膜包成髓鞘，末端的旁结袢贴近轴膜。相邻髓鞘之间露出短小的郎飞结。",
      "Trace the continuous axoplasm from the lower left. Layers of glial membrane form myelin. Paranodal loops meet the axon on either side of each exposed node of Ranvier.",
    ),
    b("第一段结间区失去髓鞘", "One internode loses its myelin"),
    b(
      "比较前两处郎飞结之间和后两处之间的轴膜。前一段缺少髓鞘，轴膜和轴浆仍然连续。本例保留原有的结区钠通道簇。",
      "Compare the two internodes. The first lacks myelin but the axonal membrane and axoplasm remain continuous. This example retains the original nodal sodium channel clusters.",
    ),
  ),
  stage(
    0.1,
    b("第一结的钠通道开放", "Sodium channels open at the first node"),
    b(
      "传入的局部电流使第一结去极化至阈值。电压门控钠通道开放，Na⁺ 从细胞外流入轴浆，进一步增强去极化。",
      "Incoming current depolarizes the first node to threshold. Voltage-gated sodium channels open. Na⁺ enters the axoplasm from outside, increasing depolarization.",
    ),
    b("第一结仍能兴奋", "The first node still fires"),
    b(
      "第一结仍达到阈值。Na⁺ 通过开放的通道进入轴浆，在这里产生动作电位。",
      "The first node still reaches threshold. Inward Na⁺ current through open channels generates an action potential here.",
    ),
  ),
  stage(
    0.25,
    b("局部电流沿轴浆扩布", "Passive spread under myelin"),
    b(
      "髓鞘提高结间区的横向电阻，降低有效电容。沿轴浆向前的局部电流使下一结逐渐去极化。箭头只标出电流向前的分量。",
      "Myelin increases transverse resistance and lowers effective capacitance. Local current through the axoplasm depolarizes the next node. Arrows show only the forward component of current.",
    ),
    b("裸露的轴膜分流", "Current spreads along exposed membrane"),
    b(
      "失去髓鞘后，结间区的有效电容增大，横向电阻下降。更多电流用于给这段膜充电或经膜流失，传向第二结的电流减弱。",
      "Myelin loss raises effective capacitance and lowers transverse resistance. Charging the exposed membrane and leakage across it leave less current to depolarize the second node.",
    ),
  ),
  stage(
    0.4,
    b("第二结再生动作电位", "The second node regenerates the spike"),
    b(
      "第二结达到阈值，密集的钠通道开放，新的 Na⁺ 内流在这里产生动作电位。第一结的钠通道经历失活后逐渐恢复。",
      "At threshold, clustered sodium channels open at the second node. Local Na⁺ entry regenerates the action potential. At the first node, recovery follows sodium channel inactivation.",
    ),
    b("第二结未达到阈值", "The second node stays below threshold"),
    b(
      "第二结只有微弱的去极化，未能引发足够的钠内流。这里没有再生动作电位。",
      "Depolarization at the second node is too small to trigger regenerative sodium entry. No new action potential develops here.",
    ),
  ),
  stage(
    0.55,
    b("下一段轴膜被动响应", "The next internode conducts passively"),
    b(
      "第二结产生的局部电流沿轴浆流向第三结。结间区电位随之改变，图中没有在每一点重复触发动作电位。",
      "Local current from the second node spreads through the axoplasm toward the third. The internodal voltage changes passively without a new spike at each point.",
    ),
    b("微弱的去极化消退", "The weak response decays"),
    b(
      "第一结的内向钠电流已经结束，第二结的被动去极化随之消退。完好的下一段髓鞘本身不能产生动作电位。",
      "Inward sodium current at the first node has ended. Passive depolarization at the second fades. The intact sheath beyond it cannot generate a spike on its own.",
    ),
  ),
  stage(
    0.7,
    b("第三结接续兴奋", "The third node fires"),
    b(
      "第三结也达到阈值。依次出现的钠内流来自各结附近的细胞外液。动作电位在不同结区再生，看起来像在结间跳跃。",
      "The third node reaches threshold. Each node admits Na⁺ from the surrounding fluid. Regeneration at successive nodes gives the impression of a jumping impulse.",
    ),
    b("第三结保持静息", "The third node stays at rest"),
    b(
      "第三结没有收到足够的去极化电流。它的钠通道仍可被激活，但这次信号未传到这里。",
      "The third node receives too little depolarizing current. Its sodium channels remain available, but this impulse does not reach it.",
    ),
  ),
  stage(
    0.85,
    b("钠通道从失活中恢复", "Sodium channels recover"),
    b(
      "钠通道失活，钾外流等电流促使膜复极。膜电位回落后，钠通道逐步恢复到可再次开放的关闭状态。图中只追踪钠离子。",
      "Sodium channels inactivate. Currents including outward potassium current repolarize the membrane. Sodium channels then recover to the closed, available state. Only Na⁺ is tracked.",
    ),
    b("本次传导受阻", "This impulse is blocked"),
    b(
      "第一结已恢复，第二、三结都未再生动作电位。脱髓鞘的影响取决于受累范围和通道分布，也可能只使传导减慢。",
      "The first node has recovered. Neither downstream node fired. Depending on the extent of myelin loss and channel distribution, conduction can also slow without failing.",
    ),
  ),
];

function create() {
  const k = sceneKit();
  const { group } = k;
  group.name = "Mammalian myelinated axon in longitudinal section";
  group.rotation.z = 0.58;
  const { paint, firstInternode } = anatomy(k);
  const signals = drivingSignals(k, paint);
  const label = (x, h, d, zh, en, priority = 1) =>
    k.label(
      new THREE.Vector3(...point(x, h, d)).applyEuler(group.rotation).toArray(),
      zh,
      en,
      priority,
    );
  const nodalLabel = b("郎飞结 · 钠通道", "Node · Na⁺ channels");
  const belowThreshold = b("第二结未达阈值", "Node 2 below threshold");
  const resting = label(
    nodes[2],
    0.69,
    0.21,
    "第三结静息",
    "Node 3 at rest",
    4,
  );
  const inflow = nodes.map((x) =>
    label(
      x - 0.168,
      0.8,
      0.2,
      "钠通道开放 · Na⁺ 内流",
      "Open channel · Na⁺ influx",
      5,
    ),
  );
  const labels = [
    label(-1.85, 1.18, 0.72, "压紧髓鞘", "Compact myelin", 3),
    label(-1.85, 0.65, 0.21, "失去髓鞘的轴膜", "Demyelinated axon", 3),
    label(0.168, 0.7, 0.2, nodalLabel.zh, nodalLabel.en, 4),
    label(0.63, -0.65, 0.36, "旁结袢", "Paranodal loops"),
    label(1.85, 0, 0.3, "连续轴浆", "Continuous axoplasm", 2),
    ...inflow,
    resting,
  ];
  function update(value, parameters = {}) {
    const p = clamp(value);
    const loss = parameters.myelin === "loss";
    firstInternode.visible = !loss;
    labels[0].active = !loss;
    labels[1].active = loss;
    const states = signals(p, loss);
    states.forEach((state, i) => (inflow[i].active = state.open));
    const blocked = loss && p >= 0.4;
    labels[2].active = !states[1].open;
    labels[2].text = blocked ? belowThreshold : nodalLabel;
    resting.active = blocked && p >= 0.7;
    group.userData = {
      process: "saltatoryConduction",
      myelin: loss ? "loss" : "intact",
      continuousAxoplasm: true,
      forwardCurrent: "proximal-to-distal",
      nodes: states.map((s) => ({
        sodiumOpen: s.open,
        refractory: s.recovery > 0.02,
        fired: s.age >= 0.023,
      })),
      conductionBlocked: blocked,
      recovered: p >= (loss ? 0.52 : 0.995),
    };
  }
  update(0);
  return {
    group,
    update,
    labels,
    camera: { position: [-7.6, 0.2, 12], target: [0, 0, 0] },
  };
}

export default {
  id: "saltatoryConduction",
  title: b("跳跃式传导", "Saltatory conduction"),
  intro: b(
    "沿哺乳动物有髓轴突的纵剖面，比较结间区的被动电流和郎飞结的动作电位再生。结区、通道和时间均作示意，省略细胞外回流路径。",
    "Compare passive current spread and nodal spike regeneration in a section of a mammalian myelinated axon. Nodes, channels and timing are schematic. Extracellular return paths are omitted.",
  ),
  duration: 34,
  stages,
  controls: [
    {
      id: "myelin",
      label: b("第一段结间区", "First internode"),
      default: "intact",
      options: [
        { value: "intact", label: b("髓鞘完整", "Intact myelin") },
        { value: "loss", label: b("局部脱髓鞘", "Focal myelin loss") },
      ],
    },
  ],
  legend: [
    { color: "#789abf", text: b("髓鞘膜层", "Myelin lamellae") },
    { color: "#644a82", text: b("结区钠通道", "Nodal sodium channels") },
    { color: "#e27e18", text: b("Na⁺ 标记", "Na⁺ markers") },
    { color: "#82412c", text: b("箭头 · 轴内电流", "Arrows · axial current") },
    {
      color: "#ea8b30",
      text: b("橙色 · 被动去极化", "Orange · passive depolarization"),
    },
    { color: "#d34c30", text: b("红色 · 结区兴奋", "Red · nodal spike") },
    { color: "#a18daf", text: b("淡紫 · 恢复期", "Lilac · recovery") },
  ],
  sources: [
    {
      title:
        "Cohen et al. (2020) — Saltatory Conduction along Myelinated Axons Involves a Periaxonal Nanocircuit",
      url: "https://pubmed.ncbi.nlm.nih.gov/31883793/",
    },
    {
      title:
        "The paranodal cytoskeleton clusters Na⁺ channels at nodes of Ranvier",
      url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC5279941/",
    },
    {
      title: "Internodal conduction in undissected demyelinated nerve fibres",
      url: "https://pubmed.ncbi.nlm.nih.gov/4647244/",
    },
    {
      title:
        "Bostock & Grafe (1985) — Activity-dependent excitability changes in normal and demyelinated rat spinal root axons",
      url: "https://pubmed.ncbi.nlm.nih.gov/4032313/",
    },
  ],
  create,
};

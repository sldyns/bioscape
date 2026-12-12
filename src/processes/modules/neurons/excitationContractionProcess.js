import * as T from "three";
import {
  makeParts,
  sarcolemma,
  cisterna,
  junction,
  sarcomere,
  releaseY,
  pumpX,
  gateZ,
  thickY,
  halfLength,
  rowOffset,
  troponinX,
  thinLength,
  thickLength,
} from "./excitationContractionGeometry.js";

const b = (zh, en) => ({ zh, en });
const stage = (at, zh, en, detail, description) => ({
  at,
  title: b(zh, en),
  description: b(detail, description),
});
const clamp = (x) => (Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0);
function ramp(p, a, b) {
  const x = clamp((p - a) / (b - a));
  return x * x * (3 - 2 * x);
}
const pulse = (p, a, b, c, d) => ramp(p, a, b) - ramp(p, c, d);

const stages = [
  stage(
    0,
    "动作电位进入横小管",
    "Excitation enters the T-tubule",
    "肌膜向内凹陷形成横小管，管腔与细胞外液相通。金色波带表示膜去极化沿肌膜向深处传播。选择静息时，这一波带和随后的收缩都不会出现。",
    "The sarcolemma folds inward to form a T-tubule open to extracellular fluid. Gold shading tracks membrane depolarization. At rest there is no incoming wave or twitch.",
  ),
  stage(
    0.16,
    "三联体感受电压变化",
    "Voltage sensing at the triad",
    "一个横小管和两侧的肌浆网终池构成三联体。横小管膜上的 CaV1.1 感受去极化，构象变化经耦联复合体传给相邻终池膜上的 RyR1。",
    "Two terminal cisternae of the sarcoplasmic reticulum flank a T-tubule. Depolarization changes the shape of CaV1.1 in the tubule membrane. This change is coupled to RyR1 in the adjacent cisternal membrane.",
  ),
  stage(
    0.31,
    "肌浆网释放 Ca²⁺",
    "Calcium leaves the SR",
    "RyR1 开放，终池内的 Ca²⁺ 进入肌浆。哺乳动物骨骼肌发生单收缩时，触发这一步无需细胞外 Ca²⁺ 经 CaV1.1 内流。随着膜复极，释放逐渐停止。",
    "RyR1 opens and stored Ca²⁺ flows into the sarcoplasm. In a mammalian skeletal muscle twitch, this release does not require Ca²⁺ entry through CaV1.1. Release subsides as the membrane repolarizes.",
  ),
  stage(
    0.47,
    "细肌丝解除抑制",
    "Thin filaments become available",
    "Ca²⁺ 与肌钙蛋白 C 结合，原肌球蛋白移位。肌球蛋白头结合肌动蛋白，消耗 ATP 的横桥循环使两侧细肌丝向中央滑动。在图示负荷下，Z 盘靠近，肌丝本身长度不变。",
    "Ca²⁺ binds troponin C and tropomyosin shifts. ATP-powered myosin cycling pulls thin filaments towards the centre. Under the illustrated load, Z discs approach each other while filament lengths stay constant.",
  ),
  stage(
    0.66,
    "SERCA 回收 Ca²⁺",
    "SERCA recaptures calcium",
    "释放减弱后，肌浆网上的 SERCA 泵利用 ATP 将 Ca²⁺ 送回网腔。回收与收缩部分重叠。肌浆游离 Ca²⁺ 浓度下降，Ca²⁺ 逐渐从肌钙蛋白 C 解离。",
    "As release wanes, SERCA uses ATP to pump Ca²⁺ back into the SR. Uptake overlaps contraction. Falling free Ca²⁺ in the sarcoplasm favours Ca²⁺ dissociation from troponin C.",
  ),
  stage(
    0.82,
    "舒张与长度恢复",
    "Relaxation and length recovery",
    "原肌球蛋白重新遮挡结合位点，主动张力下降。图中肌节在外部牵拉和被动弹性作用下恢复原长。舒张本身不会主动把肌丝推开。",
    "Tropomyosin again restricts binding and active tension falls. External stretch and passive elasticity restore the length shown here. Relaxation itself does not actively push the filaments apart.",
  ),
];

// The representative ions cross the SR wall only in the two transporter
// apertures. Between scales the paths fan forward, clear of the membrane,
// then follow the translating troponin pockets until their release.
function placeCalcium(ion, p, shift) {
  const { object, s, i } = ion;
  const lead = i * 0.015,
    t = p - lead,
    site = i % 2;
  const bind = i < 4,
    row = i < 2 ? 1 : -1;
  const x0 = 1.72 + 0.6 * site + 0.064 * Math.sin(2 * i) + (i === 2 ? 0.21 : 0),
    y0 = 0.538 + 0.526 * Math.floor(i / 2) + 0.079 * site;
  const z0 = -0.075 + 0.08 * site;
  const x1 = bind ? troponinX[site] - shift : 1.01 + site * 1.76;
  const y1 = bind ? thickY + row * rowOffset + 0.144 : -0.64;
  const z1 = bind ? 0.31 : 0.36;
  const pair = 2 - Math.floor(i / 2);
  const uptake = p - pair * 0.083;
  const inlet = pumpX + (site ? 1 : -1) * 0.051;
  const at = object.position;
  // Keep each bound pair inside the enlarged SERCA pocket.
  object.scale.setScalar(
    0.064 - 0.018 * pulse(uptake, 0.6, 0.642, 0.731, 0.766),
  );
  function move(a, b, x, y, z, tx, ty, tz, time) {
    const f = 0.6 * ramp(time, a, b) + 0.4 * clamp((time - a) / (b - a));
    at.set(s * (x + (tx - x) * f), y + (ty - y) * f, z + (tz - z) * f);
  }
  if (t < 0.304) move(0.272, 0.304, x0, y0, z0, 1.465, releaseY, gateZ, t);
  else if (t < 0.347)
    move(0.304, 0.347, 1.465, releaseY, gateZ, 0.68, releaseY, gateZ, t);
  else if (t < 0.38)
    move(0.347, 0.38, 0.68, releaseY, gateZ, 0.68, releaseY, 0.568, t);
  else if (t < 0.431)
    move(
      0.38,
      0.431,
      0.68,
      releaseY,
      0.568,
      0.864 + site * 0.55,
      0.04,
      0.667,
      t,
    );
  else if (uptake < 0.594)
    move(0.431, 0.487, 0.864 + site * 0.55, 0.04, 0.667, x1, y1, z1, t);
  else if (uptake < 0.648) {
    move(0.594, 0.648, x1, y1, z1, inlet, -0.49, 0.39, uptake);
    if (bind && row < 0)
      at.z += 0.31 * Math.sin((Math.PI * (uptake - 0.594)) / 0.054);
  } else if (uptake < 0.676)
    move(0.648, 0.676, inlet, -0.49, 0.39, inlet, -0.35, gateZ, uptake);
  else if (uptake < 0.719)
    move(0.676, 0.719, inlet, -0.35, gateZ, inlet, 0.339, gateZ, uptake);
  else move(0.719, 0.807, inlet, 0.339, gateZ, x0, y0, z0, uptake);
  ion.compartment =
    t < 0.304 || uptake >= 0.719
      ? "SR"
      : t < 0.347
        ? "RyR1"
        : uptake >= 0.676
          ? "SERCA"
          : bind && t >= 0.487 && uptake < 0.594
            ? "troponin"
            : "sarcoplasm";
}

function create() {
  const group = new T.Group();
  group.name = "Mammalian skeletal muscle · triad to sarcomere";
  const parts = makeParts();
  const voltage = sarcolemma(group, parts),
    motion = sarcomere(group, parts);
  const couplers = [],
    ions = [];
  const calcium = new T.MeshStandardMaterial({
    color: "#ffa322",
    emissive: "#d87a0c",
    emissiveIntensity: 0.32,
    roughness: 0.28,
  });
  for (const s of [-1, 1]) {
    const side = parts.part(
      group,
      s === 1 ? "Right cisterna" : "Left cisterna",
    );
    side.scale.x = s;
    cisterna(side, parts);
    couplers.push(junction(side, parts));
    for (let i = 0; i < 6; i++) {
      const object = new T.Mesh(parts.sphere, calcium);
      object.name = "Transported Ca²⁺";
      group.add(object);
      ions.push({ object, s, i });
    }
  }
  parts.finish();
  const labels = [];
  function label(zh, en, position, priority = 6) {
    const item = { text: b(zh, en), position, priority };
    labels.push(item);
    return item;
  }
  const surface = label("肌膜", "Sarcolemma", [-2.29, 2.59, 0.14]);
  const tubule = label("横小管", "T-tubule", [0.42, 1.69, 0.14], 8);
  const store = label("肌浆网终池", "Terminal cisterna", [-2.22, 1.98, 0.202]);
  const sensor = label(
    "CaV1.1 电压感受器",
    "CaV1.1 voltage sensor",
    [-0.42, 1.228, 0.088],
    10,
  );
  const pore = label(
    "RyR1 释放通道",
    "RyR1 release channel",
    [0.92, 1.22, 0.14],
    10,
  );
  const cargo = label("Ca²⁺", "Ca²⁺", [0, 0, 0], 8);
  const pump = label(
    "SERCA 钙泵",
    "SERCA pump",
    [pumpX + 0.134, -0.128, gateZ],
    10,
  );
  const troponin = label("肌钙蛋白 C", "Troponin C", [0, 0, 0], 9);
  const centre = label("双极粗肌丝", "Bipolar thick filament", [
    0,
    thickY,
    0.3,
  ]);
  const zDisc = label("Z 盘", "Z disc", [0, thickY, 0.34], 8);
  const data = group.userData;
  Object.assign(data, {
    process: "excitationContraction",
    specimen: "mammalian skeletal muscle",
    thinFilamentLength: thinLength,
    thickFilamentLength: thickLength,
    filamentLengthsConstant: true,
    extracellularCalciumTrigger: false,
    ATPAvailable: true,
  });
  function update(progress, parameters = {}) {
    const active = parameters.excitation !== "rest";
    const p = active ? clamp(progress) : 0;
    const sensed = pulse(p, 0.203, 0.274, 0.396, 0.466);
    const open = pulse(p, 0.261, 0.304, 0.424, 0.469);
    const exposed = pulse(p, 0.475, 0.546, 0.781, 0.839);
    const bound = pulse(p, 0.535, 0.566, 0.697, 0.746);
    const stroke = pulse(p, 0.566, 0.68, 0.747, 0.811);
    const shift = 0.404 * pulse(p, 0.566, 0.68, 0.84, 0.987);
    let uptake = 0;
    for (let j = 0; j < 3; j++)
      uptake += pulse(p - j * 0.083, 0.662, 0.688, 0.706, 0.741);
    voltage(p);
    motion(shift, exposed, bound, stroke);
    for (const couple of couplers) couple(sensed, open, uptake);
    let stored = 0,
      onTroponin = 0,
      throughPump = 0;
    for (const ion of ions) {
      placeCalcium(ion, p, shift);
      if (ion.compartment === "SR") stored++;
      if (ion.compartment === "troponin") onTroponin++;
      if (ion.compartment === "SERCA") throughPump++;
    }
    surface.active = p < 0.16;
    tubule.active = p < 0.31;
    store.active = p < 0.16 || (p >= 0.31 && p < 0.47) || p >= 0.66;
    sensor.active = p >= 0.16 && p < 0.31;
    pore.active = p >= 0.16 && p < 0.47;
    pump.active = p >= 0.66 && p < 0.91;
    troponin.active = p >= 0.47 && p < 0.66;
    troponin.position[0] = -(troponinX[0] - shift - 0.078);
    troponin.position[1] = thickY + rowOffset + 0.122;
    troponin.position[2] = 0.222;
    cargo.active = (p >= 0.31 && p < 0.47) || (p >= 0.66 && p < 0.91);
    ions[
      p < 0.38 ? 0 : p < 0.47 ? 3 : p < 0.738 ? 10 : p < 0.813 ? 8 : 6
    ].object.position.toArray(cargo.position);
    centre.active = (p >= 0.47 && p < 0.66) || p >= 0.91;
    zDisc.active = p >= 0.47;
    zDisc.position[0] = halfLength - shift;
    Object.assign(data, {
      excitation: active ? "pulse" : "rest",
      voltageSensor: sensed,
      ryr1Opening: open,
      calciumInSR: stored,
      calciumOnTroponin: onTroponin,
      calciumInSERCA: throughPump,
      bindingSitesExposed: exposed > 0.5,
      crossBridgesAttached: bound > 0.5,
      sarcomereLength: 2 * (halfLength - shift),
    });
  }
  update(0);
  return {
    group,
    labels,
    update,
    camera: { position: [2.4, 2.4, 12], target: [0, 0, 0] },
  };
}

export default {
  id: "excitationContraction",
  title: b(
    "骨骼肌兴奋–收缩耦联",
    "Skeletal muscle excitation–contraction coupling",
  ),
  intro: b(
    "观察一次动作电位怎样引起哺乳动物骨骼肌的单收缩，或切换至静息状态作对照。上方三联体与下方肌节分别放大。仅显示部分蛋白与 Ca²⁺，动作已放慢，横桥运动简化为一次同步摆动。",
    "Follow one twitch in mammalian skeletal muscle or compare with rest. The triad above and sarcomere below are enlarged separately. Selected proteins and calcium ions are shown in slow motion, with one synchronized stroke representing cross-bridge cycling.",
  ),
  duration: 34,
  stages,
  controls: [
    {
      id: "excitation",
      label: b("肌膜兴奋", "Membrane excitation"),
      default: "pulse",
      options: [
        { value: "pulse", label: b("一次动作电位", "One action potential") },
        { value: "rest", label: b("静息", "At rest") },
      ],
    },
  ],
  legend: [
    { color: "#b37682", text: b("肌膜与横小管", "Sarcolemma and T-tubule") },
    { color: "#71a99d", text: b("肌浆网", "Sarcoplasmic reticulum") },
    { color: "#ffa322", text: b("Ca²⁺ 小球", "Ca²⁺ ions") },
    { color: "#8974ab", text: b("RyR1 通道", "RyR1 channels") },
    { color: "#5683a0", text: b("SERCA 泵", "SERCA pumps") },
  ],
  sources: [
    {
      title:
        "In situ structural insights into the excitation-contraction coupling mechanism of skeletal muscle",
      url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC10954225/",
    },
    {
      title:
        "Ca²⁺ permeation and/or binding to CaV1.1 fine-tunes skeletal muscle Ca²⁺ signaling to sustain muscle function",
      url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC4340672/",
    },
    {
      title:
        "Excitation-contraction coupling in mammalian skeletal muscle: Blending old and last-decade research",
      url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC9478590/",
    },
  ],
  create,
};

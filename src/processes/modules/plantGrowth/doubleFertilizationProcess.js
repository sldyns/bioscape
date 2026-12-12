import { THREE, sceneKit, clamp, ease, bilingual as b } from "../../kit.js";
import { gameteFusionSurface } from "./fusionSurface.js";
import { anchorLabel } from "./structuralDetail.js";
function create() {
  const k = sceneKit(),
    { group } = k;
  const integ = k.material("#b3be94"),
    sac = k.material("#c8cba7", {
      transparent: true,
      opacity: 0.15,
      depthWrite: false,
    }),
    eggMat = k.material("#a9bcb0", {
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
    synergidMat = k.material("#d2bc98", {
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    }),
    maternal = k.material("#8a80a4"),
    paternal = k.material("#c88f6c"),
    tubeMat = k.material("#b5a17b");
  // A cutaway ovule is maternal multicellular tissue, not a single generic cell.
  const tissueMats = [k.material("#bec69d"), k.material("#aeba92")];
  // The opaque bevel ends at z = 0.152. Keep the exact sphere triangles
  // except those wholly buried beneath it (0.17 - 0.025 * 0.72).
  const exposed = k.sphere.clone(),
    faces = exposed.index.array,
    surface = [];
  for (let i = 0; i < faces.length; i += 3) {
    const triangle = faces.subarray(i, i + 3);
    if (triangle.some((v) => exposed.attributes.position.getZ(v) > -0.72))
      surface.push(...triangle);
  }
  exposed.setIndex(surface);
  const integumentCells = [];
  for (let layer = 0; layer < 2; layer++)
    for (let cell = 0; cell < 28; cell++) {
      const a = -Math.PI * 0.38 + (cell / 28) * Math.PI * 1.76,
        span = (Math.PI * 1.76) / 28 - 0.011,
        ri = 0.96 + layer * 0.17,
        ro = ri + 0.145;
      const shape = new THREE.Shape();
      // Trace the outer arc forward, then the inner arc in reverse.
      for (let j = 0; j < 18; j++) {
        const t = a + (Math.min(j, 17 - j) / 8) * span,
          radius = j < 9 ? ro : ri,
          x = Math.cos(t) * 1.66 * radius,
          y = Math.sin(t) * 2.36 * radius;
        if (j === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
      }
      shape.closePath();
      const mesh = k.mesh(
        new THREE.ExtrudeGeometry(shape, {
          depth: 0.32,
          bevelEnabled: true,
          bevelSize: 0.012,
          bevelThickness: 0.012,
          bevelSegments: 2,
          steps: 1,
        }),
        tissueMats[(cell + layer) % 2],
        [0, 0, -0.18],
      );
      mesh.name = "Individual maternal integument cell";
      integumentCells.push(mesh);
      const mid = a + span / 2,
        r = (ri + ro) / 2;
      k.mesh(exposed, maternal, [
        Math.cos(mid) * 1.66 * r,
        Math.sin(mid) * 2.36 * r,
        0.17,
      ]).scale.set(0.035, 0.05, 0.025);
    }
  k.ball([0, 0.2, -0.12], [1.38, 2.05, 0.36], sac);
  const spermMembrane = k.material("#c99d84", {
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const eggFusion = gameteFusionSurface(
    k,
    [eggMat, spermMembrane],
    [-0.22, -1.02, 0.12],
    [0.47, 0.53, 0.28],
    [0.45, 0.85, 0.26],
    "Egg plasma membrane with continuous sperm fusion neck",
  );
  const centralFusion = gameteFusionSurface(
    k,
    [sac, spermMembrane],
    // The two female gametes adjoin without sharing bulk cytoplasmic volume.
    // Keep the lower central-cell boundary above the egg and later embryo.
    [0, 0.83, -0.06],
    [1.15, 1.26, 0.27],
    [0.3, -0.83, 0.47],
    "Central-cell plasma membrane with continuous sperm fusion neck",
  );
  const egg = eggFusion.mesh;
  const synergids = [-1, 1].map((side) =>
    k.ball([side * 0.66, -1.58, 0.12], [0.28, 0.46, 0.22], synergidMat),
  );
  const filiform = [];
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    group.add(g);
    filiform.push(g);
    g.name = "Synergid filiform apparatus wall ingrowths";
    for (let i = 0; i < 6; i++)
      k.tube(
        [
          [side * 0.66 - 0.19 + i * 0.074, -1.98, 0.24],
          [side * 0.66 - 0.17 + i * 0.065, -1.82 + (i % 2) * 0.07, 0.29],
          [side * 0.66 - 0.13 + i * 0.055, -1.67, 0.2],
        ],
        0.017,
        integ,
        g,
        20,
      );
  }
  const nuclearEnvelope = k.material("#a297b5", {
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });
  const eggNucleus = k.ball(
    [-0.22, -0.92, 0.1],
    [0.18, 0.18, 0.13],
    nuclearEnvelope,
  );
  eggNucleus.name = "Egg maternal nucleus inside female gamete";
  const centralNucleus = k.ball(
    [0, 0.65, -0.06],
    [0.24, 0.24, 0.17],
    nuclearEnvelope,
  );
  centralNucleus.name = "Central maternal nucleus inside female gamete";
  const maternalMarks = [
    k.ball([-0.28, -0.92, 0.1], 0.05, maternal),
    k.ball([-0.075, 0.69, -0.02], 0.05, maternal),
    k.ball([0.075, 0.69, -0.02], 0.05, maternal),
  ];
  const spermMarkers = [
    k.ball([-0.17, -0.92, 0.1], 0.055, paternal),
    k.ball([0, 0.57, -0.01], 0.055, paternal),
  ];
  spermMarkers.forEach(
    (m) => (m.name = "Paternal nuclear contribution after fusion"),
  );
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.9, -3.15, 0),
    new THREE.Vector3(-1.4, -3.1, 0),
    new THREE.Vector3(0.12, -2.7, 0.05),
    new THREE.Vector3(0.66, -2.05, 0.1),
    new THREE.Vector3(0.66, -1.48, 0.15),
  ]);
  tubeMat.side = THREE.DoubleSide;
  // Keep the same eight complete rear quads per ring for both cut surfaces.
  const tubeGeometry = new THREE.TubeGeometry(path, 80, 0.145, 16),
    tubeLumenGeometry = new THREE.TubeGeometry(path, 80, 0.108, 16),
    tube = k.mesh(tubeGeometry, tubeMat),
    indices = [],
    { normal } = tubeGeometry.attributes,
    src = tubeGeometry.index.array;
  for (let i = 0; i < src.length; i += 6) {
    const a = src[i];
    if (normal.getZ(a) + normal.getZ(a + 1) < 0)
      indices.push(...src.subarray(i, i + 6));
  }
  tubeGeometry.setIndex(indices);
  tubeLumenGeometry.setIndex(tubeGeometry.index);
  k.mesh(
    tubeLumenGeometry,
    k.material("#9bae9b", { side: THREE.DoubleSide }),
    [0, 0, 0],
  );
  tube.name = "Pollen tube open-front wall and lumen";
  const vegetativeNucleus = k.ball([0, 0, 0], [0.06, 0.1, 0.05], maternal);
  const sperm = [new THREE.Group(), new THREE.Group()];
  const spermShells = [],
    rimGeometry = new THREE.TorusGeometry(0.11, 0.0054, 10, 56);
  for (const cell of sperm) {
    group.add(cell);
    const shell = k.ball([0, 0, 0], 0.12, spermMembrane, cell);
    shell.name = "Separate sperm plasma membrane before plasmogamy";
    const nucleus = k.ball([0, 0, 0], 0.055, paternal, cell);
    nucleus.name = "Paternal nucleus carried by sperm";
    const rim = k.mesh(rimGeometry, paternal, [0, 0, 0.018], cell);
    rim.name = "Sperm plasma membrane cut edge";
    spermShells.push([shell, rim]);
  }
  const tip = path.points.at(-1);
  let membranePhase = -1;
  const embryo = new THREE.Group();
  group.add(embryo);
  embryo.name = "Asymmetric two-cell Arabidopsis embryo";
  // Micropyle is below: the larger basal daughter is on that side.
  const daughters = [
    { name: "Basal embryo cell", y: -1.16, size: [0.27, 0.32, 0.2] },
    { name: "Apical embryo cell", y: -0.63, size: [0.22, 0.18, 0.17] },
  ];
  for (const { name, y, size } of daughters) {
    const cell = k.ball([-0.22, y, 0.19], size, eggMat, embryo);
    cell.name = name;
    const nucleus = k.ball([-0.22, y, 0.24], 0.09, maternal, embryo);
    nucleus.name = name + " nucleus 2n";
  }
  const divisionWall = k.mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.018, 28),
    integ,
    [-0.22, -0.82, 0.19],
    embryo,
  );
  divisionWall.name = "First embryo division wall";
  const endosperm = [
    [-0.45, 0.7],
    [0.45, 0.7],
    [0, 1.4],
    [0, 0.1],
  ].map(([x, y], i) => {
    // Free nuclei divide inside the common endosperm cytoplasm, not in a
    // raised display layer beyond the central-cell plasma membrane.
    const nucleus = k.ball([x, y, -0.06], 0.17, maternal);
    nucleus.name = `Free endosperm nucleus ${i + 1} inside central-cell lineage`;
    return nucleus;
  });
  const labels = [
    k.label(
      [-1.9, 2.58, 0.2],
      "胚珠 · 多细胞组织",
      "Ovule · multicellular tissue",
      3,
    ),
    k.label(
      [1.52, 0.82, 0.3],
      "中央细胞核 · 母方 2n",
      "Central nucleus · maternal 2n",
      3,
    ),
    k.label([-0.85, -0.7, 0.7], "卵细胞 · n", "Egg cell · n", 3),
    k.label([1.1, -1.86, 0.5], "接受花粉管的助细胞", "Receptive synergid", 2),
    k.label(
      [-2.1, -2.85, 0.3],
      "花粉管携带两个精细胞",
      "Pollen tube carries two sperm",
      2,
    ),
    k.label([-0.5, -1.2, 0.7], "2n 胚的起点", "Origin of the 2n embryo", 3),
    k.label([0.72, 1.65, 0.6], "3n 胚乳谱系", "3n endosperm lineage", 3),
  ];
  const carrying = labels[4].text;
  function update(value, parameters = {}) {
    const p = clamp(value),
      // Start with enough tube to hold the three bodies in single file.
      arrival = 0.25 + 0.75 * ease(p, 0, 0.3),
      release = ease(p, 0.3, 0.45),
      development = ease(p, 0.82, 1),
      swapped = parameters.assignment === "frontCentral";
    const nextMembranePhase = p < 0.49 ? -1 : p >= 0.62 ? 1 : p;
    if (membranePhase !== nextMembranePhase) {
      for (const surface of [eggFusion, centralFusion])
        surface.update(
          ease(p, 0.49, 0.53),
          ease(p, 0.56, 0.62),
          p >= 0.49 && p < 0.62,
        );
      membranePhase = nextMembranePhase;
    }
    // TubeGeometry samples equal arc lengths. Reveal whole rings and
    // move the contents by that same measure, including around the bend.
    const count = Math.floor(arrival * 80) * 48;
    tubeGeometry.setDrawRange(0, count);
    tubeLumenGeometry.setDrawRange(0, count);
    path.getPointAt(arrival - 0.06, vegetativeNucleus.position);
    vegetativeNucleus.visible = p < 0.31;
    filiform.forEach((g, i) => {
      g.visible = i === 0 || p < 0.63;
    });
    // Approach, docking and entry lie on the same surface normal.
    const offset =
        0.195 - 0.075 * ease(p, 0.45, 0.49) - 0.21 * ease(p, 0.515, 0.56),
      fusion = ease(p, 0.56, 0.72);
    sperm.forEach((m, i) => {
      const eggTarget = (i === 0) !== swapped;
      const targetIndex = eggTarget ? 0 : 1;
      const surface = eggTarget ? eggFusion : centralFusion;
      const lag = 0.12 + i * 0.1,
        distance = arrival + 0.5 * release - lag,
        discharged = clamp((distance - 1) / (0.5 - lag));
      // Keep each shell inside the lumen until it passes the tip.
      m.scale.setScalar(0.8 + 0.2 * discharged);
      if (distance < 1) path.getPointAt(distance, m.position);
      else {
        m.position
          .copy(surface.contact)
          .addScaledVector(surface.normal, offset);
        if (p < 0.45) m.position.lerp(tip, 1 - discharged);
        else if (fusion > 0)
          m.position.lerp(spermMarkers[targetIndex].position, fusion);
      }
      m.visible = p < 0.72;
      spermShells[i].forEach((shell) => {
        shell.visible = p < 0.49;
      });
    });
    synergids[1].scale.set(
      0.28 * (1 - 0.35 * release),
      0.46 * (1 - 0.4 * release),
      0.22,
    );
    synergids[1].visible = p < 0.63;
    egg.visible = eggNucleus.visible = p < 0.9;
    centralNucleus.visible = p < 0.86;
    spermMarkers.forEach((m) => (m.visible = p >= 0.72 && p < 0.86));
    maternalMarks.forEach((m) => {
      m.visible = p < 0.86;
    });
    embryo.visible = p >= 0.9;
    endosperm.forEach((m, i) => {
      m.visible = p >= 0.86;
      m.scale.setScalar(0.17 * (0.7 + 0.3 * development));
      m.position.x = [-0.45, 0.45, 0, 0][i] * (0.7 + 0.3 * development);
    });
    labels[1].active = labels[2].active = p < 0.72;
    labels[3].active = p < 0.63;
    labels[4].active = p < 0.48;
    labels[4].text =
      release === 0
        ? carrying
        : release < 1
          ? b("花粉管 · 释放两个精细胞", "Pollen tube · releasing two sperm")
          : b("花粉管 · 已释放两个精细胞", "Pollen tube · both sperm released");
    labels[5].active = labels[6].active = p >= 0.72;
    anchorLabel(labels[0], integumentCells[18], group);
    anchorLabel(labels[1], centralNucleus, group);
    anchorLabel(labels[2], egg, group, 8 * 49 + 24);
    anchorLabel(labels[3], synergids[1], group);
    anchorLabel(labels[4], tube, group, tubeGeometry.index.getX(count / 2));
    anchorLabel(labels[5], p < 0.9 ? eggNucleus : embryo.children[0], group);
    anchorLabel(labels[6], p < 0.86 ? centralNucleus : endosperm[0], group);
    group.userData = {
      mechanism: "angiosperm double fertilization",
      species: "Arabidopsis thaliana",
      sceneScale: "multicellular ovule",
      spermCount: 2,
      immotileSperm: true,
      assignment: swapped ? "front-central" : "front-egg",
      eggFertilized: p >= 0.72,
      centralCellFertilized: p >= 0.72,
      embryoPloidy: p >= 0.72 ? 2 : null,
      endospermPloidy: p >= 0.72 ? 3 : null,
      maternalCentralNucleusPloidy: 2,
      progress: p,
    };
  }
  update(0);
  return {
    group,
    update,
    labels,
    camera: { position: [0.5, 1, 11], target: [0, -0.1, 0] },
  };
}
export default {
  id: "doubleFertilization",
  title: b("被子植物双受精", "Angiosperm double fertilization"),
  duration: 36,
  intro: b(
    "拟南芥胚珠的多细胞组织剖面，包含母体珠被、胚囊、卵细胞和助细胞，不是单个植物细胞。中央细胞的两个母方极核已融合为 2n 核。两精细胞分别建立 2n 胚和 3n 胚乳谱系，末段压缩了后续发育时间。",
    "A multicellular Arabidopsis ovule cutaway includes maternal integuments, embryo sac, egg, and synergids; it is not one plant cell. The central cell has already fused its two maternal polar nuclei into a 2n nucleus. Two sperm establish the 2n embryo and 3n endosperm lineages; later development is time-compressed.",
  ),
  controls: [
    {
      id: "assignment",
      label: b("等价精细胞的去向示例", "Example fate of equivalent sperm"),
      default: "frontEgg",
      options: [
        {
          value: "frontEgg",
          label: b("前方精细胞进入卵", "Front sperm enters egg"),
        },
        {
          value: "frontCentral",
          label: b("前方精细胞进入中央细胞", "Front sperm enters central cell"),
        },
      ],
    },
  ],
  stages: [
    {
      at: 0,
      title: b("胚珠中的雌配子", "Female gametes in the ovule"),
      description: b(
        "母体组织包围胚囊。卵细胞为 n，中央细胞含已融合的两个母方极核。为突出双受精，三枚反足细胞在此省略；它们可持续到受精后的早期胚乳阶段。",
        "Maternal tissue surrounds the embryo sac. The egg is haploid; the central cell contains two already-fused maternal polar nuclei. The three antipodal cells are omitted for clarity; in Arabidopsis they can persist into early endosperm development.",
      ),
    },
    {
      at: 0.17,
      title: b("花粉管送达", "Pollen-tube delivery"),
      description: b(
        "花粉管经珠孔进入一枚接受性助细胞附近，携带两个无鞭毛、不主动游动的精细胞。",
        "The pollen tube enters through the micropyle near a receptive synergid, carrying two nonmotile sperm without flagella.",
      ),
    },
    {
      at: 0.33,
      title: b("释放到配子交界", "Release at the gamete boundary"),
      description: b(
        "花粉管释放两个精细胞，接受性助细胞退化。精细胞被送到卵细胞与中央细胞的交界区域。",
        "Tube discharge delivers both sperm to the boundary between egg and central cell; the receptive synergid degenerates.",
      ),
    },
    {
      at: 0.5,
      title: b("分别融合", "One sperm for each female gamete"),
      description: b(
        "精细胞膜分别与卵和中央细胞膜融合，精核随后进入雌配子并移向母核。前后精细胞不预先限定命运，两次融合没有固定先后。",
        "Sperm membranes fuse with the egg and central-cell membranes, then paternal nuclei enter the female gametes and move toward maternal nuclei. Front/back position does not fix fate, and the two fusions have no obligatory order.",
      ),
    },
    {
      at: 0.73,
      title: b("建立两种倍性", "Two ploidy outcomes"),
      description: b(
        "卵核 n 与精核 n 形成 2n 合子；中央细胞母方 2n 核与另一精核 n 形成 3n 初生胚乳核。",
        "Egg n plus sperm n yields a 2n zygote. The maternal central-cell 2n nucleus plus the other sperm n yields a 3n primary endosperm nucleus.",
      ),
    },
    {
      at: 0.88,
      title: b("胚与胚乳分别发育", "Embryo and endosperm develop"),
      description: b(
        "拟南芥合子首次不等分形成较小的顶端细胞和朝珠孔的较大基部细胞；胚乳早期进行游离核分裂。形态与时间尺度为示意。",
        "The Arabidopsis zygote first divides asymmetrically into a smaller apical cell and a larger basal cell toward the micropyle; early endosperm undergoes free-nuclear divisions. Shapes and timing are schematic.",
      ),
    },
  ],
  sources: [
    {
      title:
        "Song et al. (2014), Antipodal cells persist through fertilization in the female gametophyte of Arabidopsis",
      url: "https://pubmed.ncbi.nlm.nih.gov/25389024/",
    },
    {
      title:
        "Kawashima et al. (2014), Dynamic F-actin movement is essential for fertilization in Arabidopsis thaliana",
      url: "https://elifesciences.org/articles/04501",
    },
    {
      title:
        "Kimata et al. (2016), Cytoskeleton dynamics control the first asymmetric cell division in Arabidopsis zygote",
      url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC5150365/",
    },
    {
      title:
        "Hamamura et al. (2011), Live-cell imaging reveals the dynamics of two sperm cells during double fertilization in Arabidopsis thaliana",
      url: "https://pubmed.ncbi.nlm.nih.gov/21396821/",
    },
    {
      title:
        "Polyspermy Block in the Central Cell During Double Fertilization of Arabidopsis thaliana",
      url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7835324/",
    },
  ],
  create,
};

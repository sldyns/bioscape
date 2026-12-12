import { THREE, sceneKit, clamp, ease, bilingual as b } from "../../kit.js";

import { molecularDetail } from "./molecularDetail.js";
import { labelAnchors } from "./labelAnchors.js";

export default {
  id: "proteasome",
  title: b("泛素–蛋白酶体降解", "Ubiquitin–proteasome degradation"),
  duration: 36,
  intro: b(
    "细胞质中的单端加帽 26S 蛋白酶体示意。选择一种带 K48 型多聚泛素且具有可接近起始区的底物；该通路在动物、植物及酵母中保守。可切换有限前侧剖切以观察轴向通道。亚基轮廓与二级结构为教学示意，并非原子坐标重建。",
    "A schematic singly capped 26S proteasome in the cytosol. The selected substrate carries a K48-linked polyubiquitin chain and an accessible initiation region. This pathway is conserved in animals, plants, and yeast. A selectable front cutaway reveals the axial channel. Subunit envelopes and secondary structures are schematic, not an atomic-coordinate reconstruction.",
  ),
  controls: [
    {
      id: "tag",
      label: b("底物标记", "Substrate tag"),
      default: "ubiquitin",
      options: [
        {
          value: "ubiquitin",
          label: b("K48 多聚泛素标记", "K48 polyubiquitin tag"),
        },
        { value: "untagged", label: b("无标记对照", "Untagged comparison") },
      ],
    },
    {
      id: "shell",
      label: b("20S 观察方式", "20S view"),
      default: "cutaway",
      options: [
        {
          value: "cutaway",
          label: b("前侧剖切 · 显示内腔", "Front cutaway · chamber"),
        },
        {
          value: "whole",
          label: b("完整四环外观", "Complete four-ring exterior"),
        },
      ],
    },
  ],
  stages: [
    {
      at: 0,
      title: b("可识别的底物", "A recognizable substrate"),
      description: b(
        "示例从已带泛素链的蛋白开始，省略 E1、E2、E3 标记反应。并非所有泛素修饰都意味着降解。",
        "The example starts with an already ubiquitylated protein and omits E1, E2, and E3 tagging reactions. Not every ubiquitin modification signals degradation.",
      ),
    },
    {
      at: 0.16,
      title: b("19S 识别与起始", "19S recognition and initiation"),
      description: b(
        "19S 受体结合泛素链，ATPase 马达捕获可接近的非折叠起始区。本例无标记对照不被有效招募；这不是对全部底物的普遍规则。",
        "19S receptors bind the ubiquitin chain and the ATPase motor captures an accessible unstructured initiation region. The untagged comparison is not efficiently recruited here; this is not a universal rule for all substrates.",
      ),
    },
    {
      at: 0.34,
      title: b("展开与移除泛素", "Unfold and remove ubiquitin"),
      description: b(
        "ATP 驱动的六聚体马达拉动多肽并使折叠结构展开。入口附近的 Rpn11 切除泛素链，与底物转运相协调。",
        "The ATP-driven hexameric motor pulls the polypeptide and unfolds folded domains. Rpn11 near the entrance removes the ubiquitin chain in coordination with substrate translocation.",
      ),
    },
    {
      at: 0.52,
      title: b("穿过轴向通道", "Pass through the axial channel"),
      description: b(
        "展开的多肽经过开放的 α 环闸门进入 20S 核心。由外到内依次为 α–β–β–α 四层七聚体环；β 环催化位点朝向内腔。",
        "The unfolded chain passes the open α-ring gate into the 20S core. Four heptameric rings form an α–β–β–α stack, with catalytic sites on β subunits facing the chamber.",
      ),
    },
    {
      at: 0.72,
      title: b("蛋白水解", "Proteolysis"),
      description: b(
        "内腔的催化位点将多肽切成短肽。输出是短肽，不是直接完成全部氨基酸回收；后续肽酶步骤未展示。",
        "Catalytic sites inside the chamber cleave the chain into short peptides. The output is peptides rather than complete amino-acid recycling; downstream peptidases are omitted.",
      ),
    },
    {
      at: 0.9,
      title: b("泛素回收", "Ubiquitin recycling"),
      description: b(
        "移除的泛素链可由去泛素化酶拆解并回收。动画将此后续过程画在入口旁；未显示具体酶。无标记对照保持完整。",
        "The removed ubiquitin chain can be disassembled by deubiquitylating enzymes and recycled. This downstream step is shown beside the entrance without a specific enzyme. The untagged comparison remains intact.",
      ),
    },
  ],
  sources: [
    {
      title: "Dong et al. 2019: substrate-engaged human 26S proteasome",
      url: "https://www.nature.com/articles/s41586-018-0736-4",
    },
    {
      title:
        "de la Pena et al. 2018: Substrate-engaged 26S proteasome structures",
      url: "https://www.lander-lab.com/pdfs/30309908.pdf",
    },
    {
      title:
        "Proteasome in action: substrate degradation by the 26S proteasome",
      url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC8106498/",
    },
    {
      title: "Structure and Function of the 26S Proteasome",
      url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6422034/",
    },
  ],
  create({ rootId = "cell" } = {}) {
    const k = sceneKit(),
      { group } = k;
    const alpha = k.material("#8ca7b2"),
      beta = k.material("#a1b8ac"),
      motorMat = k.material("#718f9d"),
      lidMat = k.material("#b8ac86"),
      ubMat = k.material("#b3956b"),
      substrate = k.material("#ae86a0"),
      peptide = k.material("#bd999f"),
      active = k.material("#be805c");
    const detail = molecularDetail(k);
    // Four seven-subunit rings. A finite two-subunit front sector can be
    // removed; opaque remaining subunits retain the actual annular cavity.
    // Wedge envelopes and secondary structures are teaching geometry, not PDB fits.
    const shell = new THREE.Group(),
      cutawayParts = [];
    shell.name = "20S alpha7 beta7 beta7 alpha7 core";
    group.add(shell);
    const corePalette = [
      [k.material("#729ba9"), k.material("#86aeba")],
      [k.material("#a6bba0"), k.material("#bac9a7")],
      [k.material("#a0b69a"), k.material("#b4c4a3")],
      [k.material("#729ba9"), k.material("#86aeba")],
    ];
    // Each subunit has closed contact faces. Ring/subunit seams are grooves
    // in the OUTER surface, never holes communicating with the catalytic lumen.
    const ringGeometries = [true, false].map((isAlpha) => {
      const outer = isAlpha ? 1.25 : 1.19;
      const inner = isAlpha ? 0.47 : 0.66;
      const half = Math.PI / 7,
        segments = 12;
      const levels = [-0.31, -0.23, 0.23, 0.31];
      const vertices = [],
        indices = [];
      const index = (side, y, a) =>
        side * levels.length * (segments + 1) + y * (segments + 1) + a;
      for (let side = 0; side < 2; side++)
        for (let y = 0; y < levels.length; y++)
          for (let a = 0; a <= segments; a++) {
            const angle = -half + (2 * half * a) / segments;
            const r =
              side === 0
                ? inner
                : outer -
                  (y === 0 || y === levels.length - 1 ? 0.12 : 0) -
                  0.07 * Math.pow(Math.abs(angle / half), 8);
            vertices.push(r * Math.cos(angle), levels[y], r * Math.sin(angle));
          }
      const quad = (a, b, c, d) => indices.push(a, c, b, a, d, c);
      for (let y = 0; y < levels.length - 1; y++)
        for (let a = 0; a < segments; a++) {
          quad(
            index(0, y, a),
            index(0, y + 1, a),
            index(0, y + 1, a + 1),
            index(0, y, a + 1),
          );
          quad(
            index(1, y, a + 1),
            index(1, y + 1, a + 1),
            index(1, y + 1, a),
            index(1, y, a),
          );
        }
      for (let a = 0; a < segments; a++) {
        quad(
          index(0, 0, a + 1),
          index(1, 0, a + 1),
          index(1, 0, a),
          index(0, 0, a),
        );
        const top = levels.length - 1;
        quad(
          index(0, top, a),
          index(1, top, a),
          index(1, top, a + 1),
          index(0, top, a + 1),
        );
      }
      for (let y = 0; y < levels.length - 1; y++) {
        quad(
          index(0, y, 0),
          index(1, y, 0),
          index(1, y + 1, 0),
          index(0, y + 1, 0),
        );
        quad(
          index(0, y + 1, segments),
          index(1, y + 1, segments),
          index(1, y, segments),
          index(0, y, segments),
        );
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(vertices, 3),
      );
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      return geometry;
    });
    for (let layer = 0; layer < 4; layer++) {
      const isAlpha = layer === 0 || layer === 3;
      const ring = new THREE.Group();
      ring.name = `20S ${isAlpha ? "alpha" : "beta"} ring ${layer}`;
      ring.position.y = 0.05 - layer * 0.62;
      shell.add(ring);
      for (let i = 0; i < 7; i++) {
        const angle = (i * Math.PI * 2) / 7 + 0.18;
        const unit = new THREE.Group();
        unit.name = `20S ${isAlpha ? "alpha" : "beta"} subunit ${layer}:${i}`;
        unit.rotation.y = -angle;
        ring.add(unit);
        const volume = k.mesh(
          ringGeometries[isAlpha ? 0 : 1],
          corePalette[layer][i % 2],
          [0, 0, 0],
          unit,
        );
        volume.name = `20S protein volume ${layer} ${i}`;
        // Outward-facing surface fold: readable subunit articulation, never
        // filling the axial lumen or continuing across ring interfaces.
        const fold = detail.fold(
          unit,
          "outer protein fold",
          [isAlpha ? 1.3 : 1.24, 0, 0],
          [0.29, 0.27, 0.16],
          corePalette[layer][i % 2],
          isAlpha ? alpha : beta,
          { sheetCount: 3, helixCount: 1 },
        );
        fold.rotation.y = Math.PI / 2;
        if (Math.sin(angle) > 0.62) cutawayParts.push(unit);
      }
    }
    const catalytic = [];
    for (const y of [-0.57, -1.19])
      for (let i = 0; i < 3; i++) {
        const a = ([3, 4, 0][i] * Math.PI * 2) / 7 + 0.18;
        catalytic.push(
          k.ball(
            [Math.cos(a) * 0.65, y, Math.sin(a) * 0.65],
            [0.11, 0.1, 0.1],
            active,
          ),
        );
      }
    catalytic.forEach((mesh, index) => {
      mesh.name = `beta catalytic site ${index} (beta${[1, 2, 5][index % 3]})`;
    });
    const motor = [],
      poreLoops = [];
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3,
        unit = new THREE.Group();
      unit.name = `Rpt ATPase ${i + 1}`;
      group.add(unit);
      unit.position.set(Math.cos(a) * 0.83, 0.8, Math.sin(a) * 0.83);
      unit.rotation.y = -a + Math.PI / 2;
      detail.fold(
        unit,
        "AAA large domain",
        [0, 0, 0],
        [0.4, 0.38, 0.4],
        motorMat,
        alpha,
        { sheetCount: 3, helixCount: 2 },
      );
      detail.fold(
        unit,
        "AAA small helical domain",
        [0.26, 0.24, -0.05],
        [0.23, 0.24, 0.24],
        motorMat,
        lidMat,
        { sheetCount: 0, helixCount: 3 },
      );
      k.ball([-0.23, 0.18, 0.24], [0.08, 0.09, 0.035], active, unit);
      for (let j = 0; j < 3; j++)
        k.ball([-0.23 + j * 0.063, 0.28, 0.24], 0.034, lidMat, unit);
      motor.push(unit);
      const loop = k.tube(
        [
          [Math.cos(a) * 0.62, 0.77, Math.sin(a) * 0.62],
          [Math.cos(a) * 0.41, 0.73, Math.sin(a) * 0.41],
          [Math.cos(a) * 0.065, 0.68, Math.sin(a) * 0.065],
        ],
        0.05,
        lidMat,
      );
      loop.name = `ATPase pore loop ${i}`;
      poreLoops.push(loop);
    }
    const gate = [],
      gateShape = new THREE.BoxGeometry(0.41, 0.075, 0.1);
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7;
      const m = k.mesh(gateShape, alpha, [
        Math.cos(a) * 0.37,
        0.21,
        Math.sin(a) * 0.37,
      ]);
      m.rotation.y = -a;
      gate.push(m);
    }
    // Regulatory lid arches beside the motor, not a second sealed chamber.
    k.tube(
      [
        [-1.07, 0.6, -0.25],
        [-1.43, 1.24, -0.32],
        [-0.92, 1.7, -0.28],
        [-0.18, 1.45, -0.27],
      ],
      0.19,
      lidMat,
    );
    k.ball([-1.14, 1.65, -0.16], [0.34, 0.25, 0.28], lidMat);
    k.ball([-0.14, 1.35, 0.1], [0.24, 0.14, 0.22], active); // Rpn11
    const receptor = k.ball([-1.28, 1.88, 0.18], [0.23, 0.19, 0.17], ubMat);
    receptor.name = "19S ubiquitin receptor docking site";
    detail.fold(
      group,
      "ubiquitin receptor",
      [-1.28, 1.88, 0.18],
      [0.3, 0.26, 0.25],
      ubMat,
      lidMat,
      { sheetCount: 3, helixCount: 1 },
    );
    detail.fold(
      group,
      "Rpn11 catalytic domain",
      [-0.14, 1.35, 0.1],
      [0.26, 0.2, 0.23],
      active,
      lidMat,
      { sheetCount: 3, helixCount: 1 },
    );
    detail.fold(
      group,
      "19S lid scaffold",
      [-1.05, 1.1, -0.5],
      [0.48, 0.58, 0.38],
      lidMat,
      alpha,
      { sheetCount: 4, helixCount: 2 },
    );
    const residues = [],
      links = [],
      original = [];
    for (let i = 0; i < 42; i++) {
      const u = i * 0.1,
        folded = Math.max(0, u - 0.8);
      const pos = [
        -2.5 + 0.3 * Math.sin(folded * 8),
        1.45 + 0.68 + Math.min(u, 0.8) + folded * 0.45,
        0.18 + 0.22 * Math.sin(folded * 6),
      ];
      original.push(pos);
      residues.push(k.ball(pos, 0.073, substrate));
      residues.at(-1).name = `substrate residue ${i}`;
      if (i > 0) {
        links.push(k.segment(original[i - 1], pos, 0.039, substrate));
        links.at(-1).name = `substrate peptide bond ${i - 1}`;
      }
    }
    const ubiquitin = [],
      ubLinks = [];
    for (let i = 0; i < 4; i++) {
      const m = detail.fold(
        group,
        `ubiquitin ${i + 1}`,
        [-3.08 - i * 0.22, 2.85 + i * 0.2, 0.2],
        [0.19, 0.18, 0.17],
        ubMat,
        lidMat,
        { sheetCount: 3, helixCount: 1 },
      );
      ubiquitin.push(m);
      if (i)
        ubLinks.push(
          k.segment(
            [-3.08 - (i - 1) * 0.22, 2.85 + (i - 1) * 0.2, 0.2],
            [-3.08 - i * 0.22, 2.85 + i * 0.2, 0.2],
            0.036,
            ubMat,
          ),
        );
    }
    const attachment = k.segment(
      [-2.92, 2.84, 0.2],
      [-3.08, 2.85, 0.2],
      0.036,
      ubMat,
    );
    attachment.name = "substrate ubiquitin linkage";
    const peptides = [];
    let peptideShape;
    for (let j = 0; j < 7; j++) {
      const g = new THREE.Group();
      group.add(g);
      if (peptideShape) k.mesh(peptideShape, peptide, [0, 0, 0], g);
      else
        peptideShape = k.tube(
          [
            [-0.12, 0, 0],
            [0, 0.05, 0.03],
            [0.13, -0.03, 0],
            [0.21, 0.02, -0.03],
          ],
          0.047,
          peptide,
          g,
        ).geometry;
      g.name = `product peptide ${j}`;
      peptides.push(g);
    }
    // Keep covalent release and product emergence continuous without moving
    // endpoints or changing the mechanism-specific visibility thresholds.
    const revealPeptides = peptides.map((fragment) => detail.fade(fragment)),
      revealUbLinks = ubLinks.map((link) => detail.fade(link)),
      revealAttachment = detail.fade(attachment);
    const labels = [
      k.label(
        [0, 0, 0],
        "已标记底物 · 可接近起始区",
        "Tagged substrate · accessible initiation region",
        2,
      ),
      k.label([0, 0, 0], "K48 多聚泛素", "K48 polyubiquitin", 2),
      k.label([0, 0, 0], "19S · ATPase 六聚体", "19S · ATPase hexamer", 3),
      k.label([0, 0, 0], "20S · α–β–β–α", "20S · α–β–β–α", 3),
      k.label([0, 0, 0], "β 催化腔", "β catalytic chamber", 2),
      k.label([0, 0, 0], "Rpn11", "Rpn11", 2),
      k.label([0, 0, 0], "短肽释放", "Peptide release", 2),
      k.label([0, 0, 0], "泛素回收", "Ubiquitin recycling", 2),
    ];
    const anchor = labelAnchors(labels),
      rpn11Anchor = group.getObjectByName("Rpn11 catalytic domain").children[0],
      motorAnchor = motor[1].children[0].children[0],
      coreAnchor = group.getObjectByName("20S beta subunit 1:0").children[1]
        .children[0],
      peptideAnchor = peptides[0].children[0],
      peptidePoint = peptideAnchor.geometry.parameters.path.getPoint(0.5);
    const engaged = new THREE.Vector3(),
      atCut = new THREE.Vector3(),
      attached = new THREE.Vector3(),
      free = new THREE.Vector3();
    const taggedLabel = labels[0].text,
      untaggedLabel = b(
        "无标记底物 · 本例不招募",
        "Untagged substrate · not recruited here",
      );
    let lastDock, lastTravel, lastTagged;
    function poseSubstrate(dock, travel, tagged) {
      if (dock === lastDock && travel === lastTravel && tagged === lastTagged)
        return;
      residues.forEach((m, i) => {
        const u = i * 0.1 - travel,
          folded = Math.max(0, u - 0.8);
        engaged.set(
          0.3 * Math.sin(folded * 8),
          0.68 + Math.min(u, 0.8) + folded * 0.45,
          0.22 * Math.sin(folded * 6),
        );
        m.position.fromArray(original[i]).lerp(engaged, dock);
        m.visible = !tagged || m.position.y > -0.85;
      });
      links.forEach((m, i) => {
        detail.join(m, residues[i].position, residues[i + 1].position, 0.039);
        m.visible = residues[i].visible && residues[i + 1].visible;
      });
      lastDock = dock;
      lastTravel = travel;
      lastTagged = tagged;
    }
    const update = (value, parameters = {}) => {
      const p = clamp(value),
        tagged = parameters.tag !== "untagged",
        dock = tagged ? ease(p, 0.07, 0.3) : 0,
        // Residue 12 reaches the Rpn11 linkage position before chain release.
        travel = tagged
          ? 0.53 * ease(p, 0.3, 0.48) + 5.97 * ease(p, 0.5, 0.93)
          : 0,
        feed = travel / 6.5,
        release = tagged ? ease(p, 0.48, 0.64) : 0,
        recycle = tagged ? ease(p, 0.83, 1) : 0,
        motorActivity = tagged
          ? ease(p, 0.3, 0.36) * (1 - ease(p, 0.85, 0.93))
          : 0;
      cutawayParts.forEach((m) => {
        m.visible = parameters.shell === "whole";
      });
      poseSubstrate(dock, travel, tagged);
      ubiquitin.forEach((m, i) => {
        m.visible = tagged;
        const anchor = residues[12].position;
        atCut.set(-0.28 - i * 0.22, 1.35 + i * 0.2, 0.1);
        attached.set(
          anchor.x - 0.28 - i * 0.22,
          anchor.y + i * 0.2,
          anchor.z + 0.1,
        );
        free.set(
          -1.98 - i * 0.22 - recycle * i * 0.12,
          3 + i * 0.2 + recycle * Math.sin(i) * 0.3,
          0.2 + recycle * i * 0.15,
        );
        m.position.copy(p <= 0.48 ? attached : atCut.lerp(free, release));
      });
      ubLinks.forEach((m, i) => {
        detail.join(m, ubiquitin[i].position, ubiquitin[i + 1].position, 0.039);
        revealUbLinks[i](tagged ? 1 - ease(recycle, 0, 0.15) : 0);
      });
      detail.join(
        attachment,
        residues[12].position,
        ubiquitin[0].position,
        0.039,
      );
      revealAttachment(tagged ? 1 - ease(p, 0.46, 0.48) : 0);
      // Preserve the exact chemical cut boundary for labels and science probes.
      attachment.visible = tagged && p <= 0.48;
      gate.forEach((m, i) => {
        const a = (i * Math.PI * 2) / 7,
          r = 0.37 + dock * 0.31;
        m.position.set(Math.cos(a) * r, 0.21, Math.sin(a) * r);
        m.rotation.y = -a + dock * 0.7;
      });
      motor.forEach((m, i) => {
        const stroke = motorActivity * Math.sin(p * 45 + i);
        m.position.y = 0.75 + stroke * 0.04;
        poreLoops[i].position.y = stroke * 0.075;
      });
      peptides.forEach((m, j) => {
        // Six-residue teaching fragments emerge in the same order as
        // their source chain crosses the catalytic chamber.
        const q = clamp((travel - (1.53 + j * 0.6)) / 1.35);
        revealPeptides[j](tagged ? ease(q, 0, 0.14) : 0);
        const axial = Math.min(q / 0.65, 1),
          outside = Math.max(0, (q - 0.65) / 0.35);
        // Earlier products travel farther, so later fragments never overtake them.
        m.position.set(
          (j % 2 ? 1 : -1) * outside * (2.1 - j * 0.25),
          -1.05 - axial * 1.35 - outside * 0.35,
          outside * (j % 3) * 0.1,
        );
        m.rotation.z = (j - 3) * 0.3 * outside;
      });
      catalytic.forEach((m) => {
        const activation = 1 + (tagged ? feed * 0.14 : 0);
        m.scale.set(0.11 * activation, 0.1 * activation, 0.1 * activation);
      });
      labels[0].text = tagged ? taggedLabel : untaggedLabel;
      labels[0].active = residues[41].visible && residues[41].position.y > 1.45;
      anchor[0](residues[41]);
      anchor[1](ubiquitin[2].children[0]);
      anchor[2](motorAnchor);
      anchor[3](coreAnchor);
      // This real beta2 site is exposed through the default front cutaway;
      // beta5 on the right is occluded by its foreground beta subunit.
      anchor[4](catalytic[1]);
      anchor[5](rpn11Anchor);
      anchor[6](peptideAnchor, peptidePoint.x, peptidePoint.y, peptidePoint.z);
      anchor[7](ubiquitin[2].children[0]);
      labels[1].active = tagged && release < 0.5;
      labels[4].active = parameters.shell !== "whole";
      labels[7].active = tagged && release > 0.5;
      labels[6].active = peptides[0].visible;
      group.userData = {
        structuralDetail:
          "28 folded core subunits, six bilobed ATPases, inward pore loops, schematic secondary structures",
        process: "proteasome",
        rootId,
        compartment: "cytosol",
        substrate: tagged ? "K48 polyubiquitylated" : "untagged comparison",
        cutaway: parameters.shell !== "whole",
        ringTopology: "alpha7-beta7-beta7-alpha7",
        motorSubunits: 6,
        tagReleased: release === 1,
        gateOpen: dock > 0.8,
        translocation: "19S to axial 20S chamber",
        peptidesReleased: peptides.filter((m) => m.visible).length,
        ubiquitinRecycled: recycle === 1,
        complete: p === 1,
      };
    };
    update(0);
    return {
      group,
      materials: detail.inventory(group),
      update,
      labels,
      camera: { position: [3.2, 2.2, 8.4], target: [-0.35, 0.55, 0] },
    };
  },
};

import * as THREE from "three";
import { sceneKit, clamp, ease, bilingual as b } from "../../kit.js";
import { pittedVesselWall, chloroplastFactory } from "./structuralDetail.js";
import {
  bindPointLabel,
  bindVertexLabel,
  nearestSurfaceVertex,
} from "./labelAnchors.js";
const process = {
  id: "plantLongDistanceTransport",
  title: b("木质部运输与蒸腾", "Xylem transport and transpiration"),
  intro: b(
    "被子植物根—茎—叶的组织级纵向剖示，多个细胞与器官组合，比例经过压缩。连续木质部水柱连接根部吸水与叶片湿细胞壁蒸发；蒸腾产生张力，木质部本身没有主动水泵。比较中途闭孔与持续开放；忽略根压、栓塞及不同植物的解剖差异。示踪速度仅用于定性比较。",
    "A compressed tissue-level longitudinal section across an angiosperm root, stem and leaf, combining multiple cells and organs. A continuous xylem water column links root uptake to evaporation from wet leaf walls. Transpiration generates tension; xylem contains no active water pump. Compare mid-sequence stomatal closure with continued opening. Root pressure, embolism and anatomical variation are omitted. Tracer speeds are qualitative.",
  ),
  duration: 34,
  controls: [
    {
      id: "stomata",
      label: b("叶片气孔", "Leaf stomata"),
      default: "close",
      options: [
        { value: "close", label: b("中途收窄气孔", "Narrow stomata midway") },
        { value: "open", label: b("保持开放", "Keep stomata open") },
      ],
    },
  ],
  stages: [
    {
      at: 0,
      title: b("根—茎—叶的连续通路", "A continuous root–stem–leaf path"),
      description: b(
        "成熟导管由多个失去原生质体的细胞连接而成。木质化壁支撑开放管腔；蓝色透明体表示连续液态水。",
        "Mature vessel elements are connected cells that have lost their protoplasts. Lignified walls support open lumina; translucent blue represents continuous liquid water.",
      ),
    },
    {
      at: 0.15,
      title: b("湿叶肉细胞壁蒸发", "Evaporation from wet mesophyll walls"),
      description: b(
        "水从叶肉细胞的湿壁蒸发到胞间气隙，再以水蒸气经气孔扩散到空气。液水并非直接从根以蒸气形式上升。",
        "Water evaporates from wet mesophyll walls into intercellular air spaces, then diffuses as vapor through stomata. Water rising from the roots is liquid, not vapor.",
      ),
    },
    {
      at: 0.31,
      title: b("张力牵引水柱", "Tension pulls the water column"),
      description: b(
        "蒸发降低叶片水势；内聚力使木质部水柱传递张力，黏附与木质化壁有助于保持通路。",
        "Evaporation lowers leaf water potential. Cohesion transmits tension through the xylem water column; adhesion and lignified walls help maintain the path.",
      ),
    },
    {
      at: 0.47,
      title: b("根吸水补充", "Root uptake replenishes water"),
      description: b(
        "根毛是根表皮细胞的延伸。示踪水从土壤经根毛和皮层进入木质部，方向取决于总体水势梯度。根内的径向屏障和并行通路在此简化。",
        "The root hair extends from an epidermal cell. Tracers follow water from soil through the hair and cortex into the xylem along the overall water-potential gradient. Radial barriers and parallel routes within the root are simplified.",
      ),
    },
    {
      at: 0.65,
      title: b("气孔收窄，蒸腾减弱", "Stomatal narrowing slows transpiration"),
      description: b(
        "孔隙变窄后，水蒸气扩散和木质部水流都减慢。",
        "The narrower pore slows water vapor diffusion and xylem flow.",
      ),
      conditionCopy: [
        {
          when: { stomata: "open" },
          title: b("开放气孔维持蒸腾", "Open stomata sustain transpiration"),
          description: b(
            "水蒸气继续通过气孔扩散到空气中。",
            "Water vapor continues to diffuse through the open pores into the air.",
          ),
        },
      ],
    },
    {
      at: 0.88,
      title: b("连续水柱仍然存在", "The water column remains"),
      description: b(
        "蒸腾减弱后，导管内水柱保持连续，图中示踪颗粒移动变慢。",
        "Reduced transpiration leaves a continuous liquid column in the vessel. The tracers move more slowly in this schematic.",
      ),
      conditionCopy: [
        {
          when: { stomata: "open" },
          title: b("水柱继续流动", "The water column keeps flowing"),
          description: b(
            "导管内水柱保持连续，示踪颗粒继续向叶运动。",
            "The water column remains continuous, and the tracers continue moving toward the leaf.",
          ),
        },
      ],
    },
  ],
  sources: [
    {
      title: "OpenStax Biology 2e — Roots",
      url: "https://openstax.org/books/biology-2e/pages/30-3-roots",
    },
    {
      title: "OpenStax Biology 2e — Transport of Water and Solutes in Plants",
      url: "https://openstax.org/books/biology-2e/pages/30-5-transport-of-water-and-solutes-in-plants",
    },
    {
      title:
        "Wheeler and Stroock — The transpiration of water at negative pressures in a synthetic tree",
      url: "https://www.nature.com/articles/nature07226",
    },
  ],
  create() {
    const k = sceneKit(),
      { group } = k;
    const lignin = k.material("#ae9975"),
      waterMat = k.material("#7eaec5", {
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      }),
      cellMat = k.material("#b9c6a1", {
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
      wallMat = k.material("#93a77d");
    // Each element has a cut edge, side-wall pit apertures and an open end plate.
    const vesselGeometry = pittedVesselWall(),
      makeChloroplast = chloroplastFactory(k);
    const pitMembranes = new THREE.InstancedMesh(
        k.sphere,
        k.material("#d1c7a8"),
        90,
      ),
      pitTemp = new THREE.Object3D();
    group.add(pitMembranes);
    pitMembranes.name = "thin primary-wall pit membranes";
    let pitIndex = 0;
    for (let i = 0; i < 3; i++) {
      const center = -1.65 + i * 1.84,
        shell = k.mesh(
          vesselGeometry,
          k.material("#b9ac8b", { side: THREE.DoubleSide }),
          [-0.85, center, 0],
        );
      shell.name = "pitted lignified vessel wall, open lumen";
      const helix = [];
      for (let j = 0; j <= 180; j++) {
        const t = j / 180,
          angle = t * Math.PI * 8;
        helix.push([
          -0.85 + 0.51 * Math.sin(angle),
          center - 0.88 + t * 1.76,
          0.51 * Math.cos(angle),
        ]);
      }
      k.tube(helix, 0.035, lignin).name = "helical secondary wall thickening";
      for (const dy of [-0.91, 0.91]) {
        const end = k.ring(
          [-0.85, center + dy, 0],
          0.462,
          0.027,
          k.material("#948366"),
        );
        end.rotation.x = Math.PI / 2;
        end.name = "open simple perforation plate rim";
      }
      for (let row = 0; row < 5; row++)
        for (let col = 0; col < 6; col++) {
          const u = 0.085 + col * 0.165 + (row % 2) * 0.023,
            a = 0.35 + Math.PI * 1.7 * u;
          pitTemp.position.set(
            -0.85 + 0.443 * Math.sin(a),
            center - 0.7 + row * 0.35,
            0.443 * Math.cos(a),
          );
          pitTemp.rotation.set(0, a, 0);
          pitTemp.scale.set(0.052, 0.087, 0.008);
          pitTemp.updateMatrix();
          pitMembranes.setMatrixAt(pitIndex++, pitTemp.matrix);
        }
    }
    pitMembranes.instanceMatrix.needsUpdate = true;
    pitMembranes.computeBoundingSphere();
    const waterColumn = k.segment(
      [-0.85, -2.56, 0],
      [-0.85, 2.79, 0],
      0.33,
      waterMat,
    );
    waterColumn.name = "continuous liquid water column";
    // The leaf delivery branch exits through an actual membrane-backed pit in
    // the third element, rather than crossing the lignified secondary wall.
    const outletAngle = 0.35 + Math.PI * 1.7 * 0.25,
      outletY = -1.65 + 2 * 1.84 - 0.7 + 4 * 0.35,
      outletPoint = (radius) => [
        -0.85 + radius * Math.sin(outletAngle),
        outletY,
        radius * Math.cos(outletAngle),
      ];
    k.tube(
      [
        outletPoint(0.26),
        outletPoint(0.38),
        outletPoint(0.49),
        outletPoint(0.62),
        [0.35, 2.72, 0.04],
        [0.95, 2.7, 0.04],
        [1.5, 2.84, 0],
        [1.7, 2.9, 0],
      ],
      0.025,
      waterMat,
    ).name = "liquid delivery through lateral pit to wet mesophyll wall";
    // Root tissue: multiple living cortical cells and a narrow hair contacting soil water.
    const rootCells = [],
      rootGeometry = new THREE.BoxGeometry(0.67, 0.89, 0.56),
      rootEdges = new THREE.EdgesGeometry(rootGeometry),
      rootEdgeMaterial = new THREE.LineBasicMaterial({ color: "#a2af8b" }),
      rootWallGeometry = new THREE.BoxGeometry(0.67, 0.89, 0.045),
      tissueWall = k.material("#a2b18a"),
      corticalFace = k.material("#ddd7b3");
    for (let i = 0; i < 4; i++) {
      const rootCell = k.mesh(rootGeometry, cellMat, [
        -3.65 + i * 0.73,
        -2.66,
        0,
      ]);
      const tissue = i === 0 ? "root epidermal" : "root cortical";
      rootCell.name = tissue + " cell";
      rootCells.push(rootCell);
      k.mesh(rootWallGeometry, tissueWall, [
        -3.65 + i * 0.73,
        -2.66,
        -0.303,
      ]).name = tissue + " rear wall cutaway";
      const cytoplasm = k.ball(
        [-3.65 + i * 0.73, -2.66, -0.23],
        [0.285, 0.39, 0.035],
        corticalFace,
      );
      cytoplasm.name = tissue + " cytoplasm cut surface";
      const edges = new THREE.LineSegments(rootEdges, rootEdgeMaterial);
      edges.position.set(-3.65 + i * 0.73, -2.66, 0);
      group.add(edges);
    }
    const hairTip = new THREE.Vector3(-4.5, -3.12, 0);
    const hairBase = new THREE.Vector3(-3.94, -2.65, 0);
    const hairPath = new THREE.CatmullRomCurve3([
      hairTip,
      new THREE.Vector3(-4.3, -2.67, 0),
      hairBase,
    ]);
    // A front window in the root-hair wall exposes the intracellular portion
    // of the route. The distal end retains the closed tip of an epidermal cell.
    const section = new THREE.Shape();
    const startAngle = (-3 * Math.PI) / 4,
      endAngle = (3 * Math.PI) / 4;
    section.absarc(0, 0, 0.115, startAngle, endAngle, false);
    section.absarc(0, 0, 0.088, endAngle, startAngle, true);
    section.closePath();
    k.mesh(
      new THREE.ExtrudeGeometry(section, {
        extrudePath: hairPath,
        steps: 48,
        curveSegments: 14,
        bevelEnabled: false,
      }),
      wallMat,
    ).name = "root hair wall cutaway";
    const outward = hairPath.getTangent(0).negate();
    const cap = k.mesh(
      new THREE.SphereGeometry(0.115, 28, 14, 0, 2 * Math.PI, 0, Math.PI / 2),
      wallMat,
      hairTip.toArray(),
    );
    cap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), outward);
    cap.name = "closed root hair tip";
    const rootPath = new THREE.CurvePath();
    rootPath.add(
      new THREE.LineCurve3(
        hairTip.clone().addScaledVector(outward, 0.32),
        hairTip,
      ),
    );
    rootPath.add(hairPath);
    // The condensed tissue path joins the water column through the open
    // basal end of the first element, clear of its lignified side wall.
    rootPath.add(
      new THREE.CatmullRomCurve3([
        hairBase,
        new THREE.Vector3(-3.65, -2.65, 0),
        new THREE.Vector3(-2.4, -2.66, 0.08),
        new THREE.Vector3(-1.57, -2.68, 0.08),
        new THREE.Vector3(-1.19, -2.78, 0.08),
        new THREE.Vector3(-0.91, -2.7, 0.08),
        new THREE.Vector3(-0.85, -2.5, 0.08),
      ]),
    );
    k.mesh(
      new THREE.TubeGeometry(rootPath, 120, 0.037, 8, false),
      waterMat,
    ).name = "soil to xylem uptake route";
    for (let i = 0; i < 9; i++)
      k.ball(
        [-4.5 + (i % 3) * 0.38, -3.6 + Math.floor(i / 3) * 0.24, -0.25],
        [0.14, 0.08, 0.12],
        k.material("#b4a78f"),
      );
    // Rear hemishells retain the exact wet outer wall and leave the anterior
    // air space and its vapor route unobstructed.
    const mesophyllWallGeometry = new THREE.SphereGeometry(
      1,
      24,
      16,
      Math.PI,
      Math.PI,
    );
    // Leaf section: chloroplast-bearing mesophyll cells border an actual air space.
    for (let i = 0; i < 4; i++) {
      const x = 0.5 + (i % 2) * 1.2,
        y = 1.4 + Math.floor(i / 2) * 2;
      k.ball([x, y, 0], [0.54, 0.5, 0.34], cellMat).name =
        "mesophyll cell surface";
      const mesophyllWall = k.mesh(mesophyllWallGeometry, tissueWall, [
        x,
        y,
        0,
      ]);
      mesophyllWall.scale.set(0.54, 0.5, 0.34);
      mesophyllWall.name = "mesophyll rear wall cutaway";
      for (let j = 0; j < 4; j++) {
        const t = (j * Math.PI) / 2;
        const plastid = makeChloroplast(group, 0.29);
        plastid.position.set(
          x + 0.34 * Math.cos(t),
          y + 0.29 * Math.sin(t),
          0.28,
        );
        plastid.rotation.x = Math.PI / 2;
      }
    }
    // Wet film lies on the lower surface of the upper-right mesophyll cell.
    // Every vapor path starts on this same surface before entering the air.
    const wetPoint = (angle) =>
        new THREE.Vector3(
          1.7 + 0.54 * Math.sin(angle),
          3.4 - 0.5 * Math.cos(angle),
          0,
        ),
      wetPoints = [];
    for (let i = 0; i <= 32; i++)
      wetPoints.push(wetPoint(-0.8 + (i / 32) * 1.6).toArray());
    const wetFilm = k.tube(wetPoints, 0.046, k.material("#72a6bc"));
    wetFilm.name = "wet mesophyll wall film";
    const guardTop = k.ball([3.16, 0, 0], [0.32, 0.3, 0.26], wallMat),
      guardBottom = k.ball([3.16, 0, 0], [0.32, 0.3, 0.26], wallMat);
    guardTop.name = "upper leaf guard cell";
    guardBottom.name = "lower leaf guard cell";
    const epidermis = k.material("#c1c7a8"),
      upper = k.mesh(k.cylinder, epidermis, [3.16, 0, 0]),
      lower = k.mesh(k.cylinder, epidermis, [3.16, 0, 0]);
    const xylem = [],
      xylemMaterial = k.material("#427fa7");
    for (let i = 0; i < 14; i++)
      xylem.push(
        k.ball([-0.85 + Math.sin(i * 2.4) * 0.16, 0, 0.1], 1, xylemMaterial),
      );
    const uptake = [];
    const uptakeMaterial = k.material("#5b98bb", {
      transparent: true,
      depthWrite: false,
    });
    for (let i = 0; i < 6; i++) {
      const marker = k.ball(
        [0, 0, 0],
        0.05,
        i === 0 ? uptakeMaterial : uptakeMaterial.clone(),
      );
      marker.name = "root water uptake tracer";
      uptake.push(marker);
    }
    const vapor = [],
      vaporPaths = [],
      vaporMaterial = k.material("#a9c6d4", {
        transparent: true,
        opacity: 1,
        depthWrite: false,
      });
    for (let i = 0; i < 15; i++) {
      const birth = wetPoint(-0.65 + (i / 14) * 1.3);
      vaporPaths.push(
        new THREE.CatmullRomCurve3([
          birth,
          new THREE.Vector3(birth.x + 0.12, birth.y - 0.24, 0.1),
          new THREE.Vector3(2.4, 2.37, 0.15),
          new THREE.Vector3(3.16, 2.37, 0.15),
          new THREE.Vector3(4.62, 2.62, 0.15),
        ]),
      );
      // Separate materials are prebuilt so cohorts can fade independently.
      const material = i === 0 ? vaporMaterial : vaporMaterial.clone();
      const tracer = k.ball([0, 0, 0], 0.052, material);
      tracer.name = "water-vapor tracer";
      vapor.push(tracer);
    }
    const labels = [
      k.label(
        [-3.5, -3.34, 0.6],
        "根组织 · 吸水",
        "Root tissue · water uptake",
        2,
      ),
      k.label(
        [-1.6, -0.2, 0.7],
        "木质部：连续液水",
        "Xylem: continuous liquid water",
        3,
      ),
      k.label(
        [0.45, 3.9, 0.6],
        "湿叶肉壁 · 蒸发界面",
        "Wet mesophyll wall · evaporation",
        2,
      ),
      k.label([2.15, 2.37, 0.1], "胞间气隙", "Intercellular air space", 2),
      // Symmetric motion leaves the outlet centered between the guard cells.
      k.label([3.16, 2.37, 0.15], "气孔 → 空气", "Stoma → atmosphere", 3),
    ];
    const updateLabelAnchors = [
      bindPointLabel(labels[0], rootCells[0], [0, 0, 0.28]),
      bindPointLabel(labels[1], waterColumn, [0, 0, 1]),
      bindVertexLabel(
        labels[2],
        wetFilm,
        nearestSurfaceVertex(wetFilm, [1.7, 2.9, 0.046]),
      ),
    ];
    function update(value, parameters = {}) {
      const p = clamp(value),
        close = parameters.stomata !== "open",
        closure = close ? ease(p, 0.65, 0.85) : 0,
        activity = ease(p, 0.12, 0.32),
        flow = activity * (1 - 0.83 * closure),
        t = (p - 0.65) / 0.2,
        integral =
          p <= 0.65
            ? 0
            : p >= 0.85
              ? p - 0.75
              : 0.2 * (t * t * t - 0.5 * t * t * t * t),
        distance = 4 * p - (close ? 3.32 * integral : 0);
      // Seat both epidermal edges against the guard cells as the pore narrows.
      const shift = 0.25 * closure;
      guardTop.position.y = 2.94 - shift;
      guardBottom.position.y = 1.8 + shift;
      upper.scale.set(0.08, 0.83 + shift, 0.08);
      lower.scale.set(0.08, 0.78 + shift, 0.08);
      upper.position.y = 4.05 - upper.scale.y / 2;
      lower.position.y = 0.74 + lower.scale.y / 2;
      updateLabelAnchors.forEach((updateAnchor) => updateAnchor());
      const rise = ease(p, 0.28, 0.31),
        uptakeStart = ease(p, 0.43, 0.46);
      xylem.forEach((m, i) => {
        const t = (distance + i / 14) % 1;
        // Taper opaque tracers to zero where they recycle along the column.
        const size = Math.min(rise, 16 * t, 16 * (1 - t));
        m.visible = size > 0;
        m.position.y = -2.5 + 5.14 * t;
        m.scale.set(0.055 * size, 0.14 * size, 0.055 * size);
      });
      uptake.forEach((m, i) => {
        m.visible = p > 0.43;
        const t = (distance + i / 6) % 1;
        rootPath.getPoint(t, m.position);
        m.material.opacity =
          uptakeStart * ease(t, 0, 0.045) * (1 - ease(t, 0.95, 1));
      });
      const vaporStart = ease(p, 0.14, 0.18),
        residual = vaporStart * (1 - ease(closure, 0.35, 0.95));
      vapor.forEach((m, i) => {
        const t = (distance + i / 15) % 1;
        vaporPaths[i].getPoint(t, m.position);
        // Smooth density reduction preserves in-flight continuity while the
        // integrated travel distance slows. Endpoint fades also hide recycling.
        const cohort = i < 3 ? vaporStart : residual;
        m.material.opacity =
          cohort * ease(t, 0, 0.045) * (1 - ease(t, 0.92, 1));
      });
      group.userData = {
        process: "plantLongDistanceTransport",
        scale: "multicellular-root-stem-leaf",
        condition: close ? "stomatal-narrowing" : "stomata-open",
        poreOpening: 1 - closure,
        relativeFlow: flow,
        continuousWaterColumn: true,
        vesselStructure:
          "helical thickening, membrane-covered lateral pits, open simple perforation plates",
        xylemContents: "liquid",
        airSpaceContents: "water-vapor",
        drivingForce: "transpiration-cohesion-tension",
        activeXylemPump: false,
        flowDirection: "root-to-leaf",
      };
    }
    update(0);
    return {
      group,
      update,
      camera: { position: [0, 1.2, 14.5], target: [-0.1, 0.1, 0] },
      labels,
    };
  },
};
export default process;

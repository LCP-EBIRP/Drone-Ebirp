import { createRng } from './rng.js';

const RING_RADIUS = 3;
const RING_TUBE = 0.25;

const spawn = { x: 0, y: 1, z: 0, yaw: 0 };
const finishPad = { x: -0.5, z: 7, radius: 2.5, color: 0x10b981 };

// Room-scale slalom along +Z: gates sit 150 cm apart and alternate 50 cm
// around the centre line; the finish pad waits 100 cm past the last gate.
// The corridor is flanked by towers so the student learns to thread a
// course rather than fly a straight line.
const gates = [
    { x: 0, y: 1.5, z: 1.5, yaw: 0 },
    { x: -0.5, y: 1.5, z: 3, yaw: 0 },
    { x: 0.5, y: 1.5, z: 4.5, yaw: 0 },
    { x: -0.5, y: 1.5, z: 6, yaw: 0 },
];

function generateObstacles() {
    const rng = createRng(0x77c31);
    const obstacles = [];

    // Fixed tower pairs flanking the corridor at every gate.
    gates.forEach((gate, index) => {
        const side = index % 2 === 0 ? -1 : 1;
        obstacles.push({ x: side * 2, z: gate.z, radius: 0.4, height: 2.5, kind: 'tower' });
    });

    // Seeded practice poles away from the corridor.
    for (let i = 0; i < 6; i++) {
        const height = 1.2 + rng() * 1.2;
        const radius = 0.3 + rng() * 0.2;
        let x = 0;
        let z = 0;

        for (let attempt = 0; attempt < 100; attempt++) {
            x = (rng() < 0.5 ? -1 : 1) * (4 + rng() * 2);
            z = (rng() - 0.5) * 9;
            if (Math.abs(x) > 3.5 && Math.abs(z) < 4.5) break;
        }

        obstacles.push({ x, z, radius, height, kind: i % 2 === 0 ? 'pillar' : 'decor' });
    }

    return obstacles;
}

export const racingCircuit = {
    id: 'racing-circuit',
    difficulty: 'intermediate',
    order: 102,
    defaultTheme: 'daylight',
    spawn,
    bounds: { halfSize: 7.5, ceiling: 4 },
    ground: { size: 16, divisions: 32 },
    environment: { type: 'pavilion' },
    landingPad: { radius: 2.5, helipad: true },
    missionPad: finishPad,
    palette: {
        pillar: 0x0ea5e9,
        hazard: 0xf43f5e,
        tower: 0xf59e0b,
        ring: 0xfbbf24,
        decor: 0x64748b,
        accent: 0x22d3ee,
    },
    obstacles: generateObstacles(),
    rings: gates.map((gate) => ({
        ...gate,
        radius: RING_RADIUS,
        tube: RING_TUBE,
        gate: true,
    })),
    decor: [
        { type: 'box', x: -4.5, y: 0.3, z: -3.5, width: 1, height: 0.6, depth: 1 },
        { type: 'box', x: -4, y: 0.22, z: -3, width: 0.6, height: 0.45, depth: 0.6 },
        { type: 'box', x: 4.5, y: 0.3, z: 8, width: 1, height: 0.6, depth: 1 },
        { type: 'box', x: 4, y: 0.22, z: 7.5, width: 0.6, height: 0.45, depth: 0.6 },
    ],
    objectives: { type: 'gates' },
    pythonMission: {
        example: 'racing',
        focus: 'pads',
        titleKey: 'python.mission.racing-circuit.title',
        objectiveKey: 'python.mission.racing-circuit.objective',
        hintKeys: [
            'python.mission.racing-circuit.hint.1',
            'python.mission.racing-circuit.hint.2',
            'python.mission.racing-circuit.hint.3',
            'python.mission.racing-circuit.hint.4',
        ],
        landingPad: { x: finishPad.x, z: finishPad.z, radius: finishPad.radius },
        lesson: {
            introKey: 'python.lesson.racing-circuit.intro',
            objectiveKeys: [
                'python.lesson.racing-circuit.objective.1',
                'python.lesson.racing-circuit.objective.2',
            ],
            syntaxKey: 'python.lesson.racing-circuit.syntax',
            syntaxCaptionKey: 'python.lesson.racing-circuit.syntaxCaption',
            vocabularyKeys: [
                'python.lesson.racing-circuit.vocab.1',
                'python.lesson.racing-circuit.vocab.2',
            ],
            quiz: {
                questionKey: 'python.lesson.racing-circuit.quiz.question',
                optionKeys: [
                    'python.lesson.racing-circuit.quiz.option.1',
                    'python.lesson.racing-circuit.quiz.option.2',
                    'python.lesson.racing-circuit.quiz.option.3',
                ],
                answerIndex: 1,
                explanationKey: 'python.lesson.racing-circuit.quiz.explanation',
            },
        },
    },
};

const RING_RADIUS = 3;
const RING_TUBE = 0.25;

const spawn = { x: 0, y: 1, z: 0, yaw: 0 };
// Room-scale square flown twice: the second lap is one move_up(50) higher.
const LAP_ONE_Y = 1.5;
const LAP_TWO_Y = 2.0;

const squareGateOffsets = [
    { x: 0, z: 1.5, yaw: 0 },
    { x: -1.5, z: 3, yaw: -Math.PI / 2 },
    { x: -3, z: 1.5, yaw: Math.PI },
    { x: -1.5, z: 0, yaw: Math.PI / 2 },
];

const gates = [
    ...squareGateOffsets.map((gate) => ({ ...gate, y: LAP_ONE_Y })),
    ...squareGateOffsets.map((gate) => ({ ...gate, y: LAP_TWO_Y })),
];

export const functionForge = {
    id: 'function-forge',
    difficulty: 'intermediate',
    order: 2,
    defaultTheme: 'night',
    spawn,
    bounds: { halfSize: 6, ceiling: 4 },
    ground: { size: 14, divisions: 28 },
    // Metric test pavilion: ruled walls/floor, height rulers and a marked helipad.
    environment: { type: 'pavilion' },
    landingPad: { radius: 2.5, color: 0x10b981, helipad: true },
    palette: {
        pillar: 0x6366f1,
        hazard: 0xf43f5e,
        tower: 0x1189A7,
        ring: 0x691745,
        decor: 0xA77A11,
    },
    obstacles: [
        { x: 1.5, z: 1.5, radius: 0.4, height: 2.5, kind: 'tower' },
        { x: -4.5, z: 1.5, radius: 0.4, height: 2.5, kind: 'tower' },
    ],
    rings: gates.map((gate) => ({
        ...gate,
        radius: RING_RADIUS,
        tube: RING_TUBE,
        gate: true,
    })),
    decor: [
        { type: 'box', x: -5, y: 1.25, z: 5, width: 1.5, height: 2.5, depth: 1.5 },
        { type: 'box', x: 3, y: 1.25, z: 5, width: 1.5, height: 2.5, depth: 1.5 },
    ],
    objectives: { type: 'gates' },
    pythonMission: {
        example: 'functions',
        focus: 'functions',
        titleKey: 'python.mission.function-forge.title',
        objectiveKey: 'python.mission.function-forge.objective',
        hintKeys: [
            'python.mission.function-forge.hint.1',
            'python.mission.function-forge.hint.2',
            'python.mission.function-forge.hint.3',
            'python.mission.function-forge.hint.4',
        ],
        landingPad: { x: 0, z: 0, radius: 3 },
        lesson: {
            introKey: 'python.lesson.function-forge.intro',
            objectiveKeys: [
                'python.lesson.function-forge.objective.1',
                'python.lesson.function-forge.objective.2',
            ],
            syntaxKey: 'python.lesson.function-forge.syntax',
            syntaxCaptionKey: 'python.lesson.function-forge.syntaxCaption',
            vocabularyKeys: [
                'python.lesson.function-forge.vocab.1',
                'python.lesson.function-forge.vocab.2',
            ],
            quiz: {
                questionKey: 'python.lesson.function-forge.quiz.question',
                optionKeys: [
                    'python.lesson.function-forge.quiz.option.1',
                    'python.lesson.function-forge.quiz.option.2',
                    'python.lesson.function-forge.quiz.option.3',
                ],
                answerIndex: 0,
                explanationKey: 'python.lesson.function-forge.quiz.explanation',
            },
        },
    },
};

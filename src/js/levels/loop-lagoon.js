const RING_RADIUS = 3;
const RING_TUBE = 0.25;

const spawn = { x: 0, y: 1, z: 0, yaw: 0 };

// Room-scale square (3 x 3 m): gates sit at the midpoint of each side. The
// student flies one side per loop iteration and returns to the pad.
const gates = [
    { x: 0, y: 1.5, z: 1.5, yaw: 0 },
    { x: -1.5, y: 1.5, z: 3, yaw: -Math.PI / 2 },
    { x: -3, y: 1.5, z: 1.5, yaw: Math.PI },
    { x: -1.5, y: 1.5, z: 0, yaw: Math.PI / 2 },
];

export const loopLagoon = {
    id: 'loop-lagoon',
    difficulty: 'beginner',
    order: 1,
    defaultTheme: 'daylight',
    spawn,
    bounds: { halfSize: 6, ceiling: 4 },
    ground: { size: 14, divisions: 28 },
    // Metric test pavilion: ruled walls/floor, height rulers and a marked helipad.
    environment: { type: 'pavilion' },
    landingPad: { radius: 2.5, color: 0x7E2A0C, helipad: true },
    palette: {
        pillar: 0xA3044C,
        hazard: 0xf43f5e,
        tower: 0x432DD7,
        ring: 0xE7180B,
        decor: 0xE7180B,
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
        { type: 'box', x: -5, y: 1, z: 5, width: 1.5, height: 2, depth: 1.5 },
        { type: 'box', x: 3, y: 1, z: 5, width: 1.5, height: 2, depth: 1.5 },
    ],
    objectives: { type: 'gates' },
    pythonMission: {
        example: 'loop',
        focus: 'loops',
        titleKey: 'python.mission.loop-lagoon.title',
        objectiveKey: 'python.mission.loop-lagoon.objective',
        hintKeys: [
            'python.mission.loop-lagoon.hint.1',
            'python.mission.loop-lagoon.hint.2',
            'python.mission.loop-lagoon.hint.3',
            'python.mission.loop-lagoon.hint.4',
        ],
        landingPad: { x: 0, z: 0, radius: 3 },
        lesson: {
            introKey: 'python.lesson.loop-lagoon.intro',
            objectiveKeys: [
                'python.lesson.loop-lagoon.objective.1',
                'python.lesson.loop-lagoon.objective.2',
            ],
            syntaxKey: 'python.lesson.loop-lagoon.syntax',
            syntaxCaptionKey: 'python.lesson.loop-lagoon.syntaxCaption',
            vocabularyKeys: [
                'python.lesson.loop-lagoon.vocab.1',
                'python.lesson.loop-lagoon.vocab.2',
            ],
            quiz: {
                questionKey: 'python.lesson.loop-lagoon.quiz.question',
                optionKeys: [
                    'python.lesson.loop-lagoon.quiz.option.1',
                    'python.lesson.loop-lagoon.quiz.option.2',
                    'python.lesson.loop-lagoon.quiz.option.3',
                ],
                answerIndex: 0,
                explanationKey: 'python.lesson.loop-lagoon.quiz.explanation',
            },
        },
    },
};

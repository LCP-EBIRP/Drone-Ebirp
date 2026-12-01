const RING_RADIUS = 3;
const RING_TUBE = 0.25;

const spawn = { x: 0, y: 1, z: 0, yaw: 0 };
const missionPad = { x: -1.4, z: 6.4, radius: 3, color: 0x10b981 };

// Room-scale zig-zag: 150 cm to the first gate, a 45° leg of 200 cm, then
// straight again. Positions follow the accumulated student commands.
const gates = [
    { x: 0, y: 1.5, z: 1.5, yaw: 0 },
    { x: -1.4, y: 1.5, z: 2.9, yaw: -Math.PI / 4 },
    { x: -1.4, y: 1.5, z: 4.9, yaw: 0 },
];

export const obstacleAlley = {
    id: 'obstacle-alley',
    difficulty: 'intermediate',
    order: 3,
    defaultTheme: 'daylight',
    spawn,
    bounds: { halfSize: 7, ceiling: 4 },
    ground: { size: 16, divisions: 32 },
    // Metric test pavilion: ruled walls/floor, height rulers and a marked helipad.
    environment: { type: 'pavilion' },
    landingPad: { radius: 2.5, color: 0x10b981, helipad: true },
    missionPad,
    palette: {
        pillar: 0xf97316,
        hazard: 0xf43f5e,
        tower: 0xFFDF20,
        ring: 0xF4BB44,
        decor: 0xC11007,
    },
    obstacles: [
        { x: 1.5, z: 1.9, radius: 0.4, height: 2.5, kind: 'tower' },
        { x: -3, z: 1.9, radius: 0.4, height: 2.5, kind: 'tower' },
        { x: 1.5, z: 3.9, radius: 0.4, height: 2.5, kind: 'tower' },
        { x: -3, z: 3.9, radius: 0.4, height: 2.5, kind: 'tower' },
        { x: -0.5, z: 6.4, radius: 0.3, height: 2, kind: 'hazard' },
        { x: -2.8, z: 6.4, radius: 0.3, height: 2, kind: 'hazard' },
    ],
    rings: gates.map((gate) => ({
        ...gate,
        radius: RING_RADIUS,
        tube: RING_TUBE,
        gate: true,
    })),
    decor: [
        { type: 'box', x: -5, y: 1, z: 2.9, width: 1.2, height: 2, depth: 1.2 },
        { type: 'box', x: 5, y: 1, z: 2.9, width: 1.2, height: 2, depth: 1.2 },
    ],
    objectives: { type: 'gates' },
    pythonMission: {
        example: 'obstacles',
        focus: 'obstacles',
        titleKey: 'python.mission.obstacle-alley.title',
        objectiveKey: 'python.mission.obstacle-alley.objective',
        hintKeys: [
            'python.mission.obstacle-alley.hint.1',
            'python.mission.obstacle-alley.hint.2',
            'python.mission.obstacle-alley.hint.3',
            'python.mission.obstacle-alley.hint.4',
        ],
        landingPad: missionPad,
        lesson: {
            introKey: 'python.lesson.obstacle-alley.intro',
            objectiveKeys: [
                'python.lesson.obstacle-alley.objective.1',
                'python.lesson.obstacle-alley.objective.2',
            ],
            syntaxKey: 'python.lesson.obstacle-alley.syntax',
            syntaxCaptionKey: 'python.lesson.obstacle-alley.syntaxCaption',
            vocabularyKeys: [
                'python.lesson.obstacle-alley.vocab.1',
                'python.lesson.obstacle-alley.vocab.2',
            ],
            quiz: {
                questionKey: 'python.lesson.obstacle-alley.quiz.question',
                optionKeys: [
                    'python.lesson.obstacle-alley.quiz.option.1',
                    'python.lesson.obstacle-alley.quiz.option.2',
                    'python.lesson.obstacle-alley.quiz.option.3',
                ],
                answerIndex: 0,
                explanationKey: 'python.lesson.obstacle-alley.quiz.explanation',
            },
        },
    },
};

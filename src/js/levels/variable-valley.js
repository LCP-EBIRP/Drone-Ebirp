const RING_RADIUS = 3;
const RING_TUBE = 0.25;

const spawn = { x: 0, y: 1, z: 0, yaw: 0 };
const missionPad = { x: 0, z: 6, radius: 3, color: 0x10b981 };

// Room-scale staircase: each ring is one move_up(step) higher, 150 cm legs
// apart, so the whole route stays inside a small classroom.
const waypoints = [
    { x: 0, y: 1.5, z: 1.5 },
    { x: 0, y: 2, z: 3 },
    { x: 0, y: 2.5, z: 4.5 },
];

export const variableValley = {
    id: 'variable-valley',
    difficulty: 'beginner',
    order: 4,
    defaultTheme: 'daylight',
    spawn,
    bounds: { halfSize: 6, ceiling: 4 },
    ground: { size: 14, divisions: 28 },
    // Metric test pavilion: ruled walls/floor, height rulers and a marked helipad.
    environment: { type: 'pavilion' },
    landingPad: { radius: 2.5, color: 0x10b981, helipad: true },
    missionPad,
    palette: {
        pillar: 0x14b8a6,
        hazard: 0xf43f5e,
        tower: 0xAA0000,
        ring: 0x1C398E,
        decor: 0xFFAA00,
    },
    obstacles: [
        { x: -3.5, z: 1.5, radius: 0.5, height: 2.5, kind: 'tower' },
        { x: 3.5, z: 1.5, radius: 0.5, height: 2.5, kind: 'tower' },
        { x: -2.5, z: 4.5, radius: 0.3, height: 1.5, kind: 'hazard' },
        { x: 2.5, z: 4.5, radius: 0.3, height: 1.5, kind: 'hazard' },
    ],
    rings: waypoints.map((point) => ({
        ...point,
        yaw: 0,
        radius: RING_RADIUS,
        tube: RING_TUBE,
        gate: true,
    })),
    decor: [
        { type: 'box', x: -6.5, y: 1, z: 2.5, width: 2, height: 2, depth: 2 },
        { type: 'box', x: 6.5, y: 1, z: 2.5, width: 2, height: 2, depth: 2 },
        { type: 'box', x: -5.5, y: 0.75, z: 6, width: 1.5, height: 1.5, depth: 1.5 },
        { type: 'box', x: 5.5, y: 0.75, z: 6, width: 1.5, height: 1.5, depth: 1.5 },
    ],
    objectives: { type: 'gates' },
    pythonMission: {
        example: 'variables',
        focus: 'variables',
        titleKey: 'python.mission.variable-valley.title',
        objectiveKey: 'python.mission.variable-valley.objective',
        hintKeys: [
            'python.mission.variable-valley.hint.1',
            'python.mission.variable-valley.hint.2',
            'python.mission.variable-valley.hint.3',
            'python.mission.variable-valley.hint.4',
        ],
        landingPad: missionPad,
        lesson: {
            introKey: 'python.lesson.variable-valley.intro',
            objectiveKeys: [
                'python.lesson.variable-valley.objective.1',
                'python.lesson.variable-valley.objective.2',
                'python.lesson.variable-valley.objective.3',
            ],
            syntaxKey: 'python.lesson.variable-valley.syntax',
            syntaxCaptionKey: 'python.lesson.variable-valley.syntaxCaption',
            vocabularyKeys: [
                'python.lesson.variable-valley.vocab.1',
                'python.lesson.variable-valley.vocab.2',
                'python.lesson.variable-valley.vocab.3',
            ],
            quiz: {
                questionKey: 'python.lesson.variable-valley.quiz.question',
                optionKeys: [
                    'python.lesson.variable-valley.quiz.option.1',
                    'python.lesson.variable-valley.quiz.option.2',
                    'python.lesson.variable-valley.quiz.option.3',
                    'python.lesson.variable-valley.quiz.option.4',
                ],
                answerIndex: 0,
                explanationKey: 'python.lesson.variable-valley.quiz.explanation',
            },
        },
    },
};

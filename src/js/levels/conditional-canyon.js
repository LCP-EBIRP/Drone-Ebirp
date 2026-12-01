const RING_RADIUS = 3;
const RING_TUBE = 0.25;

const spawn = { x: 0, y: 1, z: 0, yaw: 0 };
const missionPad = { x: 0, z: 6, radius: 3, color: 0x10b981 };

// Room-scale staircase: each ring is one conditional climb higher, with 150 cm
// legs between them, so the route fits a real classroom.
const waypoints = [
    { x: 0, y: 1.5, z: 1.5 },
    { x: 0, y: 2, z: 3 },
    { x: 0, y: 2.5, z: 4.5 },
];

export const conditionalCanyon = {
    id: 'conditional-canyon',
    difficulty: 'intermediate',
    order: 5,
    defaultTheme: 'daylight',
    spawn,
    bounds: { halfSize: 6, ceiling: 4 },
    ground: { size: 14, divisions: 28 },
    // Metric test pavilion: ruled walls/floor, height rulers and a marked helipad.
    environment: { type: 'pavilion' },
    landingPad: { radius: 2.5, color: 0x10b981, helipad: true },
    missionPad,
    palette: {
        pillar: 0xf59e0b,
        hazard: 0xf43f5e,
        tower: 0x7c2d12,
        ring: 0xF4BB44,
        decor: 0x92400e,
    },
    obstacles: [
        { x: -2.5, z: 2, radius: 0.5, height: 2.5, kind: 'tower' },
        { x: 2.5, z: 2, radius: 0.5, height: 2.5, kind: 'tower' },
        { x: -3, z: 4, radius: 0.35, height: 1.5, kind: 'hazard' },
        { x: 3, z: 4, radius: 0.35, height: 1.5, kind: 'hazard' },
    ],
    rings: waypoints.map((point) => ({
        ...point,
        yaw: 0,
        radius: RING_RADIUS,
        tube: RING_TUBE,
        gate: true,
    })),
    decor: [
        { type: 'box', x: -5.5, y: 1.1, z: 2, width: 2, height: 2.2, depth: 4 },
        { type: 'box', x: 5.5, y: 1.1, z: 2, width: 2, height: 2.2, depth: 4 },
        { type: 'box', x: -6, y: 0.75, z: 5.5, width: 2, height: 1.5, depth: 2 },
        { type: 'box', x: 6, y: 0.75, z: 5.5, width: 2, height: 1.5, depth: 2 },
    ],
    objectives: { type: 'gates' },
    pythonMission: {
        example: 'conditionals',
        focus: 'conditionals',
        titleKey: 'python.mission.conditional-canyon.title',
        objectiveKey: 'python.mission.conditional-canyon.objective',
        hintKeys: [
            'python.mission.conditional-canyon.hint.1',
            'python.mission.conditional-canyon.hint.2',
            'python.mission.conditional-canyon.hint.3',
            'python.mission.conditional-canyon.hint.4',
        ],
        landingPad: missionPad,
        lesson: {
            introKey: 'python.lesson.conditional-canyon.intro',
            objectiveKeys: [
                'python.lesson.conditional-canyon.objective.1',
                'python.lesson.conditional-canyon.objective.2',
                'python.lesson.conditional-canyon.objective.3',
            ],
            syntaxKey: 'python.lesson.conditional-canyon.syntax',
            syntaxCaptionKey: 'python.lesson.conditional-canyon.syntaxCaption',
            vocabularyKeys: [
                'python.lesson.conditional-canyon.vocab.1',
                'python.lesson.conditional-canyon.vocab.2',
                'python.lesson.conditional-canyon.vocab.3',
            ],
            quiz: {
                questionKey: 'python.lesson.conditional-canyon.quiz.question',
                optionKeys: [
                    'python.lesson.conditional-canyon.quiz.option.1',
                    'python.lesson.conditional-canyon.quiz.option.2',
                    'python.lesson.conditional-canyon.quiz.option.3',
                ],
                answerIndex: 0,
                explanationKey: 'python.lesson.conditional-canyon.quiz.explanation',
            },
        },
    },
};

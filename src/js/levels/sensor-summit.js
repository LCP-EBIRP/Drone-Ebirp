const RING_RADIUS = 3;
const RING_TUBE = 0.25;

const spawn = { x: 0, y: 1, z: 0, yaw: 0 };
const missionPad = { x: 0, z: 6, radius: 3, color: 0x10b981 };

// Room-scale staircase: each ring is climbed with a while loop, 150 cm legs
// apart, so the route fits a real classroom.
const waypoints = [
    { x: 0, y: 1.5, z: 1.5 },
    { x: 0, y: 2, z: 3 },
    { x: 0, y: 2.5, z: 4.5 },
];

export const sensorSummit = {
    id: 'sensor-summit',
    difficulty: 'intermediate',
    order: 6,
    defaultTheme: 'night',
    spawn,
    bounds: { halfSize: 6, ceiling: 4 },
    ground: { size: 14, divisions: 28 },
    // Metric test pavilion: ruled walls/floor, height rulers and a marked helipad.
    environment: { type: 'pavilion' },
    landingPad: { radius: 2.5, color: 0x10b981, helipad: true },
    missionPad,
    palette: {
        pillar: 0x8b5cf6,
        hazard: 0xf43f5e,
        tower: 0xD9856C,
        ring: 0xF4BB44,
        decor: 0x877C90,
    },
    obstacles: [
        { x: -3, z: 2, radius: 0.5, height: 2.5, kind: 'tower' },
        { x: 3, z: 2, radius: 0.5, height: 2.5, kind: 'tower' },
        { x: -3, z: 4, radius: 0.32, height: 1.5, kind: 'hazard' },
        { x: 3, z: 4, radius: 0.32, height: 1.5, kind: 'hazard' },
    ],
    rings: waypoints.map((point) => ({
        ...point,
        yaw: 0,
        radius: RING_RADIUS,
        tube: RING_TUBE,
        gate: true,
    })),
    decor: [
        { type: 'box', x: -6, y: 1.6, z: 2, width: 2, height: 3.2, depth: 3 },
        { type: 'box', x: 6, y: 1.6, z: 2, width: 2, height: 3.2, depth: 3 },
        { type: 'box', x: -5.5, y: 1.1, z: 6, width: 2, height: 2.2, depth: 2 },
        { type: 'box', x: 5.5, y: 1.1, z: 6, width: 2, height: 2.2, depth: 2 },
    ],
    objectives: { type: 'gates' },
    pythonMission: {
        example: 'summit',
        focus: 'sensors',
        titleKey: 'python.mission.sensor-summit.title',
        objectiveKey: 'python.mission.sensor-summit.objective',
        hintKeys: [
            'python.mission.sensor-summit.hint.1',
            'python.mission.sensor-summit.hint.2',
            'python.mission.sensor-summit.hint.3',
            'python.mission.sensor-summit.hint.4',
        ],
        landingPad: missionPad,
        lesson: {
            introKey: 'python.lesson.sensor-summit.intro',
            objectiveKeys: [
                'python.lesson.sensor-summit.objective.1',
                'python.lesson.sensor-summit.objective.2',
                'python.lesson.sensor-summit.objective.3',
            ],
            syntaxKey: 'python.lesson.sensor-summit.syntax',
            syntaxCaptionKey: 'python.lesson.sensor-summit.syntaxCaption',
            vocabularyKeys: [
                'python.lesson.sensor-summit.vocab.1',
                'python.lesson.sensor-summit.vocab.2',
                'python.lesson.sensor-summit.vocab.3',
            ],
            quiz: {
                questionKey: 'python.lesson.sensor-summit.quiz.question',
                optionKeys: [
                    'python.lesson.sensor-summit.quiz.option.1',
                    'python.lesson.sensor-summit.quiz.option.2',
                    'python.lesson.sensor-summit.quiz.option.3',
                ],
                answerIndex: 0,
                explanationKey: 'python.lesson.sensor-summit.quiz.explanation',
            },
        },
    },
};

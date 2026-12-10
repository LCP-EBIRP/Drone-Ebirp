const RING_RADIUS = 3;
const RING_TUBE = 0.25;

const spawn = { x: 0, y: 1, z: 0, yaw: 0 };
const missionPad = { x: 0, z: 6, radius: 3, color: 0x10b981 };

// Room-scale course (DRONE-EBIRP flies real drones in 3 m rooms): the three
// rings share one altitude one move_up(50) above the takeoff hover, and the
// 150 cm legs keep the whole route inside a small classroom.
const waypoints = [
    { x: 0, y: 1.5, z: 1.5 },
    { x: 0, y: 1.5, z: 3 },
    { x: 0, y: 1.5, z: 4.5 },
];

function buildRings() {
    return waypoints.map((point) => ({
        ...point,
        yaw: 0,
        radius: RING_RADIUS,
        tube: RING_TUBE,
        gate: true,
    }));
}

export const pythonPlayground = {
    id: 'python-playground',
    difficulty: 'beginner',
    order: 0,
    defaultTheme: 'daylight',
    spawn,
    bounds: { halfSize: 6, ceiling: 4 },
    ground: { size: 14, divisions: 28 },
    // Metric test pavilion: ruled walls/floor, height rulers and a marked helipad.
    environment: { type: 'pavilion' },
    landingPad: { radius: 2.5, helipad: true },
    missionPad,
    palette: {
        pillar: 0x3b82f6,
        hazard: 0xf43f5e,
        tower: 0xD7A94B,
        ring: 0xFFBF00,
        decor: 0xD22B2B,
    },
    obstacles: [
        { x: -3.5, z: 2, radius: 0.5, height: 2.5, kind: 'tower' },
        { x: 3.5, z: 2, radius: 0.5, height: 2.5, kind: 'tower' },
    ],
    rings: buildRings(),
    decor: [
        { type: 'box', x: -5, y: 0.75, z: 5, width: 1.5, height: 1.5, depth: 1.5 },
        { type: 'box', x: 5, y: 0.75, z: 5, width: 1.5, height: 1.5, depth: 1.5 },
    ],
    objectives: { type: 'gates' },
    pythonMission: {
        example: 'playground',
        focus: 'sequence',
        titleKey: 'python.mission.python-playground.title',
        objectiveKey: 'python.mission.python-playground.objective',
        hintKeys: [
            'python.mission.python-playground.hint.1',
            'python.mission.python-playground.hint.2',
            'python.mission.python-playground.hint.3',
            'python.mission.python-playground.hint.4',
        ],
        landingPad: missionPad,
        lesson: {
            introKey: 'python.lesson.python-playground.intro',
            objectiveKeys: [
                'python.lesson.python-playground.objective.1',
                'python.lesson.python-playground.objective.2',
            ],
            syntaxKey: 'python.lesson.python-playground.syntax',
            syntaxCaptionKey: 'python.lesson.python-playground.syntaxCaption',
            vocabularyKeys: [
                'python.lesson.python-playground.vocab.1',
                'python.lesson.python-playground.vocab.2',
            ],
            quiz: {
                questionKey: 'python.lesson.python-playground.quiz.question',
                optionKeys: [
                    'python.lesson.python-playground.quiz.option.1',
                    'python.lesson.python-playground.quiz.option.2',
                    'python.lesson.python-playground.quiz.option.3',
                ],
                answerIndex: 0,
                explanationKey: 'python.lesson.python-playground.quiz.explanation',
            },
        },
    },
};

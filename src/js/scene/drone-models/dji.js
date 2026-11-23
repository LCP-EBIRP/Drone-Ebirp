import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// --- DJI Tello-inspired micro quadcopter visual model ---
// Same contract as the classic model: { group, propellers } with four
// propeller groups (FL, FR, RL, RR) spun around Y by updatePropellers().
export function createQuadcopter() {
    const droneGroup = new THREE.Group();

    // Tello signature palette: glossy white upper canopy, matte charcoal body, silver bezel
    const whiteShellMat = new THREE.MeshPhysicalMaterial({
        color: 0xf8fafc,
        metalness: 0.05,
        roughness: 0.22,
        clearcoat: 0.7,
        clearcoatRoughness: 0.18,
        envMapIntensity: 1.0,
    });
    const darkBodyMat = new THREE.MeshStandardMaterial({
        color: 0x22262e,
        metalness: 0.2,
        roughness: 0.6,
        envMapIntensity: 0.8,
    });
    const silverTrimMat = new THREE.MeshStandardMaterial({
        color: 0xd1d5db,
        metalness: 0.85,
        roughness: 0.22,
        envMapIntensity: 1.2,
    });
    const glassMat = new THREE.MeshStandardMaterial({
        color: 0x090d16,
        metalness: 0.95,
        roughness: 0.05,
        envMapIntensity: 1.5,
    });
    const bladeMat = new THREE.MeshStandardMaterial({
        color: 0x181b20,
        metalness: 0.15,
        roughness: 0.45,
    });
    const guardMat = new THREE.MeshStandardMaterial({
        color: 0x2c313a,
        metalness: 0.15,
        roughness: 0.55,
    });

    // --- Compact Integrated Fuselage ---
    // Lower dark chassis with tapered belly
    const lowerBody = new THREE.Mesh(
        new RoundedBoxGeometry(0.46, 0.13, 0.82, 4, 0.045),
        darkBodyMat
    );
    lowerBody.position.set(0, -0.02, -0.02);
    lowerBody.castShadow = true;
    droneGroup.add(lowerBody);

    // Side cooling vents (characteristic slots along the Tello flank)
    [-0.232, 0.232].forEach((sideX) => {
        [-0.08, 0.0, 0.08].forEach((ventZ) => {
            const vent = new THREE.Mesh(
                new THREE.BoxGeometry(0.01, 0.045, 0.035),
                new THREE.MeshBasicMaterial({ color: 0x0f1115 })
            );
            vent.position.set(sideX, -0.01, ventZ);
            droneGroup.add(vent);
        });
    });

    // Removable rear battery bay seam & power button on side
    const batterySeam = new THREE.Mesh(
        new RoundedBoxGeometry(0.466, 0.11, 0.012, 2, 0.004),
        new THREE.MeshBasicMaterial({ color: 0x111318 })
    );
    batterySeam.position.set(0, -0.02, -0.22);
    droneGroup.add(batterySeam);

    const powerBtn = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.015, 16),
        silverTrimMat
    );
    powerBtn.rotation.z = Math.PI / 2;
    powerBtn.position.set(0.232, -0.015, -0.14);
    droneGroup.add(powerBtn);

    // Iconic white Tello top cover plate (curved, slightly overhanging the dark body)
    const topCover = new THREE.Mesh(
        new RoundedBoxGeometry(0.48, 0.075, 0.84, 5, 0.036),
        whiteShellMat
    );
    topCover.position.set(0, 0.065, -0.01);
    topCover.castShadow = true;
    droneGroup.add(topCover);

    // Subtle contoured dome on the top shell
    const topCrown = new THREE.Mesh(
        new RoundedBoxGeometry(0.36, 0.03, 0.66, 4, 0.015),
        whiteShellMat
    );
    topCrown.position.set(0, 0.095, -0.02);
    droneGroup.add(topCrown);

    // --- Flush Front Camera (+Z) ---
    // Rounded nose bezel integrated directly into the front face
    const nosePlate = new THREE.Mesh(
        new RoundedBoxGeometry(0.34, 0.14, 0.12, 4, 0.04),
        darkBodyMat
    );
    nosePlate.position.set(0, 0.005, 0.38);
    nosePlate.castShadow = true;
    droneGroup.add(nosePlate);

    // Silver decorative camera housing ring
    const camBezel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.062, 0.068, 0.04, 28),
        silverTrimMat
    );
    camBezel.rotation.x = Math.PI / 2;
    camBezel.position.set(0, 0.005, 0.435);
    droneGroup.add(camBezel);

    // Inner dark barrel & wide-angle lens glass
    const camInner = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.048, 0.045, 24),
        darkBodyMat
    );
    camInner.rotation.x = Math.PI / 2;
    camInner.position.set(0, 0.005, 0.438);
    droneGroup.add(camInner);

    const lensGlass = new THREE.Mesh(
        new THREE.SphereGeometry(0.038, 20, 20),
        glassMat
    );
    lensGlass.scale.set(1, 1, 0.45);
    lensGlass.position.set(0, 0.005, 0.452);
    droneGroup.add(lensGlass);

    // Front Tello status LED indicator (green/yellow status dot next to camera)
    const statusLed = new THREE.Mesh(
        new THREE.SphereGeometry(0.014, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    statusLed.position.set(-0.105, 0.015, 0.435);
    droneGroup.add(statusLed);

    // --- Downward Vision Positioning System (VPS) Sensors ---
    [-0.06, 0.06].forEach((sensorX) => {
        const sensorRing = new THREE.Mesh(
            new THREE.CylinderGeometry(0.028, 0.028, 0.012, 16),
            silverTrimMat
        );
        sensorRing.position.set(sensorX, -0.086, 0.05);
        droneGroup.add(sensorRing);

        const sensorEye = new THREE.Mesh(
            new THREE.CylinderGeometry(0.018, 0.018, 0.014, 16),
            glassMat
        );
        sensorEye.position.set(sensorX, -0.087, 0.05);
        droneGroup.add(sensorEye);
    });

    // --- Arms, Brushed Motor Cans, Prop Guards & Propellers ---
    // Tello has a compact, almost-square X stance with slightly wider front/rear symmetry
    const armPositions = [
        { x: -0.62, z: 0.62, guardStart: Math.PI * 0.15, guardLen: Math.PI * 1.15 },  // FL
        { x: 0.62, z: 0.62, guardStart: -Math.PI * 0.3, guardLen: Math.PI * 1.15 },   // FR
        { x: -0.62, z: -0.62, guardStart: Math.PI * 0.7, guardLen: Math.PI * 1.15 },  // RL
        { x: 0.62, z: -0.62, guardStart: Math.PI * 1.15, guardLen: Math.PI * 1.15 },  // RR
    ];

    const propellers = [];
    armPositions.forEach((pos) => {
        const signX = Math.sign(pos.x);
        const signZ = Math.sign(pos.z);

        // Tapered molded arm extending seamlessly from the lower chassis
        const armCurve = new THREE.LineCurve3(
            new THREE.Vector3(pos.x * 0.25, -0.01, pos.z * 0.25),
            new THREE.Vector3(pos.x, 0.015, pos.z)
        );
        const arm = new THREE.Mesh(
            new THREE.TubeGeometry(armCurve, 8, 0.036, 10, false),
            darkBodyMat
        );
        arm.castShadow = true;
        droneGroup.add(arm);

        // Tall, narrow brushed-motor housing typical of the Tello
        const motorHousing = new THREE.Mesh(
            new THREE.CylinderGeometry(0.068, 0.062, 0.13, 20),
            darkBodyMat
        );
        motorHousing.position.set(pos.x, 0.025, pos.z);
        motorHousing.castShadow = true;
        droneGroup.add(motorHousing);

        // Metallic motor cap & silver accent ring
        const motorCap = new THREE.Mesh(
            new THREE.CylinderGeometry(0.055, 0.065, 0.025, 20),
            silverTrimMat
        );
        motorCap.position.set(pos.x, 0.095, pos.z);
        droneGroup.add(motorCap);

        // Integrated short landing foot directly under each motor pod (with rubber pad)
        const foot = new THREE.Mesh(
            new THREE.CylinderGeometry(0.036, 0.024, 0.065, 14),
            darkBodyMat
        );
        foot.position.set(pos.x, -0.065, pos.z);
        foot.castShadow = true;
        droneGroup.add(foot);

        const rubberPad = new THREE.Mesh(
            new THREE.CylinderGeometry(0.024, 0.022, 0.015, 14),
            silverTrimMat
        );
        rubberPad.position.set(pos.x, -0.102, pos.z);
        droneGroup.add(rubberPad);

        // --- Snap-on Tello Propeller Guard ---
        const guardRadius = 0.44;
        const guardArc = new THREE.Mesh(
            new THREE.TorusGeometry(guardRadius, 0.014, 8, 28, pos.guardLen),
            guardMat
        );
        guardArc.rotation.x = Math.PI / 2;
        guardArc.rotation.z = pos.guardStart;
        guardArc.position.set(pos.x, 0.09, pos.z);
        guardArc.castShadow = true;
        droneGroup.add(guardArc);

        // Two radial struts anchoring the prop guard back to the motor pod / arm
        [pos.guardStart + 0.12, pos.guardStart + pos.guardLen - 0.12].forEach((strutAngle) => {
            const outerX = pos.x + Math.cos(strutAngle) * guardRadius;
            const outerZ = pos.z + Math.sin(strutAngle) * guardRadius;
            const strutCurve = new THREE.LineCurve3(
                new THREE.Vector3(pos.x + signX * 0.02, 0.055, pos.z + signZ * 0.02),
                new THREE.Vector3(outerX, 0.09, outerZ)
            );
            const strut = new THREE.Mesh(
                new THREE.TubeGeometry(strutCurve, 4, 0.011, 8, false),
                guardMat
            );
            droneGroup.add(strut);
        });

        // --- Rotor Assembly ---
        const propGroup = new THREE.Group();
        propGroup.position.set(pos.x, 0.125, pos.z);

        // Smooth domed white/dark spinner cap
        const hub = new THREE.Mesh(
            new THREE.CylinderGeometry(0.036, 0.042, 0.03, 16),
            darkBodyMat
        );
        propGroup.add(hub);

        const spinnerDome = new THREE.Mesh(
            new THREE.SphereGeometry(0.035, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
            whiteShellMat
        );
        spinnerDome.position.y = 0.014;
        propGroup.add(spinnerDome);

        // Clean, sleek 2-blade micro propellers (no racing tips)
        const bladeShape = new THREE.Shape();
        bladeShape.moveTo(0.045, 0.01);
        bladeShape.quadraticCurveTo(0.18, 0.045, 0.37, 0.018);
        bladeShape.quadraticCurveTo(0.395, 0, 0.37, -0.018);
        bladeShape.quadraticCurveTo(0.18, -0.042, 0.045, -0.01);
        bladeShape.quadraticCurveTo(0.015, 0, 0.045, 0.01);

        const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
            depth: 0.005,
            bevelEnabled: true,
            bevelThickness: 0.003,
            bevelSize: 0.004,
            bevelSegments: 2,
            curveSegments: 12,
        });

        [0, Math.PI].forEach((bladeYaw) => {
            const orient = new THREE.Group();
            orient.rotation.y = bladeYaw;

            const pitch = new THREE.Group();
            pitch.rotation.x = -Math.PI / 2 + 0.14;
            orient.add(pitch);

            const bladeMesh = new THREE.Mesh(bladeGeo, bladeMat);
            bladeMesh.castShadow = true;
            pitch.add(bladeMesh);

            propGroup.add(orient);
        });

        // Subtle neutral motion-blur disc
        const blurDisc = new THREE.Mesh(
            new THREE.CylinderGeometry(0.395, 0.395, 0.003, 32),
            new THREE.MeshBasicMaterial({
                color: 0xcbd5e1,
                transparent: true,
                opacity: 0.1,
                depthWrite: false,
            })
        );
        propGroup.add(blurDisc);

        droneGroup.add(propGroup);
        propellers.push(propGroup);
    });

    return { group: droneGroup, propellers };
}

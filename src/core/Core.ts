import {
  AmbientLight,
  DoubleSide,
  FrontSide,
  GLSL3,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  OrthographicCamera,
  PerspectiveCamera,
  Quaternion,
  RawShaderMaterial,
  Scene,
  Vector3,
  WebGLRenderer,
  type XRTargetRaySpace,
} from "three";
import {
  GLTFExporter,
  OrbitControls,
  XRControllerModelFactory,
} from "three/examples/jsm/Addons";
import { makeSphericalRotation } from "@/maths/Rotation4D";
import { fragmentShader } from "@/shaders/FragmentShader";
import { vertexShader } from "@/shaders/VertexShader";
import {
  geometryFromMeshData,
  type PolychoronMeshData,
} from "./PolychoronMeshData";

export default class Core {
  cvs: HTMLCanvasElement;
  private disposed = false;
  renderer: WebGLRenderer;
  camera: OrthographicCamera;
  vrCamera: PerspectiveCamera;
  scene: Scene;
  isVRMode: boolean = false;
  controllerGrips: XRTargetRaySpace[] = [];
  polyGroup: Group = new Group();

  // 片手/両手掴み用の状態
  controllerStates: {
    [index: number]:
      | {
          grabbing: boolean;
          offsetMatrix: Matrix4; // controller^-1 * polyWorld
        }
      | undefined;
  } = {};
  twoHandInitial: {
    aIndex: number;
    bIndex: number;
    midpoint0: Vector3;
    abDir0: Vector3;
    abLen0: number;
    polyWorld0: Matrix4;
  } | null = null;
  readonly ctrls: OrbitControls;
  mesh: Mesh | null = null;
  dragRotatesIn4D = false;
  private canRotateIn4D = false;
  private readonly rotation4D = new Matrix4();
  material = new RawShaderMaterial({
    glslVersion: GLSL3,
    side: FrontSide,
    uniforms: {
      opacity: { value: 1 },
      rotation4D: { value: this.rotation4D },
      rotatedIn4D: { value: false },
    },
    vertexShader,
    fragmentShader,
  });

  constructor(cvs: HTMLCanvasElement) {
    this.cvs = cvs;
    this.scene = new Scene();

    // OrthographicCameraをデフォルトに設定
    this.camera = new OrthographicCamera();
    this.camera.position.z = 1;

    // VR用のPerspectiveCamera
    this.vrCamera = new PerspectiveCamera(75, 1, 0.01, 1000);
    this.vrCamera.position.set(0, 1.6, 3); // 人間の目線の高さ(1.6m)と適切な距離

    this.renderer = new WebGLRenderer({
      canvas: this.cvs,
      antialias: true,
      alpha: true,
      logarithmicDepthBuffer: true,
    });
    // WebXRの参照空間（床基準）
    this.renderer.xr.setReferenceSpaceType?.("local-floor");

    // WebXRを有効化
    this.renderer.xr.enabled = true;
    this.renderer.setPixelRatio(devicePixelRatio);
    this.ctrls = new OrbitControls(this.camera, this.renderer.domElement);
    // ライティング（見た目に必要最低限。オブジェクトは多胞体とコントローラのみ）
    this.scene.add(new AmbientLight());

    this.scene.add(this.camera);
    this.scene.add(this.vrCamera);
    this.scene.add(this.polyGroup);
    this.initVRControllers();
    this.renderer.setAnimationLoop(() => {
      if (this.renderer.xr.isPresenting) this.updateVRControllers();
      this.render();
    });
  }

  resizeCanvas() {
    const wrapper = this.cvs.parentElement;
    if (!wrapper || this.disposed) return;
    const { width, height } = wrapper.getBoundingClientRect();
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(width, height, false);
    const scale = 100;
    this.camera.left = -width / (2 * scale);
    this.camera.right = width / (2 * scale);
    this.camera.top = height / (2 * scale);
    this.camera.bottom = -height / (2 * scale);
    this.camera.near = -scale;
    this.camera.far = scale;
    this.camera.updateProjectionMatrix();
    this.render();
  }

  private render() {
    this.renderer.render(
      this.scene,
      this.isVRMode ? this.vrCamera : this.camera,
    );
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.ctrls.dispose();
    this.mesh?.geometry.dispose();
    this.material.dispose();
    const session = this.renderer.xr.getSession();
    if (session) {
      void session
        .end()
        .catch(console.error)
        .finally(() => this.renderer.dispose());
    } else {
      this.renderer.dispose();
    }
  }

  resetView() {
    this.ctrls.reset();
    this.resetPolyTransform();
    this.resetSphericalRotation();
  }

  private resetSphericalRotation() {
    this.rotation4D.identity();
    this.material.uniforms.rotatedIn4D.value = false;
  }

  shouldRotateIn4D(shiftKey: boolean) {
    return (
      this.canRotateIn4D && !this.isVRMode && (shiftKey || this.dragRotatesIn4D)
    );
  }

  rotateIn4D(dx: number, dy: number) {
    if (!this.mesh || !this.canRotateIn4D) return;
    const distance = Math.hypot(dx, dy);
    const span = Math.min(this.cvs.clientWidth, this.cvs.clientHeight);
    if (distance === 0 || span <= 0) return;
    const meshOrientation = this.mesh.getWorldQuaternion(new Quaternion());
    const direction = new Vector3(dx / distance, -dy / distance, 0)
      .applyQuaternion(this.camera.quaternion)
      .applyQuaternion(meshOrientation.invert());
    this.rotation4D.premultiply(
      makeSphericalRotation(direction, (Math.PI * distance) / span),
    );
    this.material.uniforms.rotatedIn4D.value = true;
  }

  // 多胞体の位置・回転・スケールを初期化
  resetPolyTransform(): void {
    // 現在のモードに応じた初期位置
    const initialZ = this.isVRMode ? -2 : 0;
    this.polyGroup.position.set(0, 0, initialZ);
    this.polyGroup.quaternion.identity();
    this.polyGroup.scale.set(1, 1, 1);

    // 掴み状態をクリア
    this.controllerStates = {};
    this.twoHandInitial = null;
  }

  // メッシュをglbとしてエクスポート
  downloadGLB() {
    if (!this.mesh) return;
    const exporter = new GLTFExporter();
    const scene = new Scene();
    const mesh = this.mesh.clone();
    mesh.material = new MeshBasicMaterial({ color: 0xffffff });
    scene.add(mesh);
    exporter.parse(
      scene,
      (gltf: ArrayBuffer | { [key: string]: unknown }) => {
        if (gltf instanceof ArrayBuffer) {
          const blob = new Blob([gltf], { type: "model/gltf-binary" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = "model.glb";
          a.click();
          URL.revokeObjectURL(url);
        } else {
          console.error(
            "GLBのエクスポートに失敗しました: 不正なデータ形式です",
          );
        }
      },
      (error: ErrorEvent) => {
        console.error("GLBのエクスポートに失敗しました:", error.message);
      },
      { binary: true },
    );
  }

  setPolychoron(data: PolychoronMeshData, dimension: number) {
    const geometry = geometryFromMeshData(data);
    this.canRotateIn4D = dimension === 4;
    if (!this.canRotateIn4D) this.resetSphericalRotation();
    if (this.mesh) {
      this.mesh.geometry.dispose();
      this.mesh.geometry = geometry;
    } else {
      this.mesh = new Mesh(geometry, this.material);
      this.mesh.scale.setScalar(0.5);
      this.mesh.frustumCulled = false;
      this.polyGroup.add(this.mesh);
    }
  }

  private initVRControllers() {
    const factory = new XRControllerModelFactory();
    for (const index of [0, 1]) {
      const controller = this.renderer.xr.getController(index);
      controller.addEventListener("selectstart", () =>
        this.onSelectStart(index),
      );
      controller.addEventListener("selectend", () => this.onSelectEnd(index));
      const grip = this.renderer.xr.getControllerGrip(index);
      grip.add(factory.createControllerModel(grip));
      this.scene.add(controller, grip);
      this.controllerGrips.push(grip);
    }
  }

  private onSelectStart(index: number) {
    const grip: Object3D = this.controllerGrips[index];

    // 片手掴み開始
    const offsetMatrix = new Matrix4()
      .copy(grip.matrixWorld)
      .invert()
      .multiply(this.polyGroup.matrixWorld.clone());

    this.controllerStates[index] = {
      grabbing: true,
      offsetMatrix,
    };

    // 両手掴みの初期化
    const grabbingIndices = Object.keys(this.controllerStates)
      .map((k) => +k)
      .filter((i) => this.controllerStates[i]?.grabbing);
    if (grabbingIndices.length === 2) {
      const aIndex = grabbingIndices[0];
      const bIndex = grabbingIndices[1];
      const gripA = this.controllerGrips[aIndex];
      const gripB = this.controllerGrips[bIndex];
      const posA0 = new Vector3().setFromMatrixPosition(gripA.matrixWorld);
      const posB0 = new Vector3().setFromMatrixPosition(gripB.matrixWorld);
      const ab0 = new Vector3().subVectors(posB0, posA0);
      const midpoint0 = new Vector3()
        .addVectors(posA0, posB0)
        .multiplyScalar(0.5);

      this.twoHandInitial = {
        aIndex,
        bIndex,
        midpoint0,
        abDir0: ab0.clone().normalize(),
        abLen0: Math.max(ab0.length(), 1e-6),
        polyWorld0: this.polyGroup.matrixWorld.clone(),
      };
    }
  }

  private onSelectEnd(index: number) {
    if (this.controllerStates[index]) {
      this.controllerStates[index].grabbing = false;
    }

    // 両手掴み解除時に片手掴みへスムーズに移行できるよう再計算
    const grabbingIndices = Object.keys(this.controllerStates)
      .map((k) => +k)
      .filter((i) => this.controllerStates[i]?.grabbing);
    if (grabbingIndices.length === 1) {
      const i = grabbingIndices[0];
      const grip = this.controllerGrips[i];
      const offsetMatrix = new Matrix4()
        .copy(grip.matrixWorld)
        .invert()
        .multiply(this.polyGroup.matrixWorld.clone());
      this.controllerStates[i] = { grabbing: true, offsetMatrix };
    }

    // 0本になったら初期状態に戻す
    if (grabbingIndices.length === 0) {
      this.twoHandInitial = null;
    }
  }

  // VRコントローラを更新
  private updateVRControllers(): void {
    // 掴んでいる本数に応じて変換
    const grabbingIndices = Object.keys(this.controllerStates)
      .map((k) => +k)
      .filter((i) => this.controllerStates[i]?.grabbing);

    if (grabbingIndices.length === 1) {
      // 片手掴み：コントローラ姿勢に追従
      const i = grabbingIndices[0];
      const grip: Object3D = this.controllerGrips[i];
      const state = this.controllerStates[i];
      if (!state) throw new Error("Controller state not found");
      const newPolyWorld = new Matrix4()
        .copy(grip.matrixWorld)
        .multiply(state.offsetMatrix);
      this.applyWorldMatrixToGroup(this.polyGroup, newPolyWorld);
    }

    if (grabbingIndices.length === 2 && this.twoHandInitial) {
      // 両手掴み：スケール + 回転（AB方向合わせ） + 並進（中点合わせ）
      const { aIndex, bIndex, midpoint0, abDir0, abLen0, polyWorld0 } =
        this.twoHandInitial;
      const gripA = this.controllerGrips[aIndex];
      const gripB = this.controllerGrips[bIndex];
      const posA1 = new Vector3().setFromMatrixPosition(gripA.matrixWorld);
      const posB1 = new Vector3().setFromMatrixPosition(gripB.matrixWorld);
      const ab1 = new Vector3().subVectors(posB1, posA1);
      const midpoint1 = new Vector3()
        .addVectors(posA1, posB1)
        .multiplyScalar(0.5);

      const dir1 = ab1.clone().normalize();
      const scale = Math.max(ab1.length() / abLen0, 1e-6);
      const qRot = new Quaternion().setFromUnitVectors(abDir0, dir1);

      const T1 = new Matrix4().makeTranslation(
        midpoint1.x,
        midpoint1.y,
        midpoint1.z,
      );
      const R = new Matrix4().makeRotationFromQuaternion(qRot);
      const S = new Matrix4().makeScale(scale, scale, scale);
      const T0inv = new Matrix4().makeTranslation(
        -midpoint0.x,
        -midpoint0.y,
        -midpoint0.z,
      );

      const m = new Matrix4()
        .multiply(T1)
        .multiply(R)
        .multiply(S)
        .multiply(T0inv)
        .multiply(polyWorld0.clone());

      this.applyWorldMatrixToGroup(this.polyGroup, m);
    }
  }

  // Groupにワールド行列を適用（position/rotation/scaleへ分解）
  private applyWorldMatrixToGroup(group: Group, world: Matrix4): void {
    const pos = new Vector3();
    const quat = new Quaternion();
    const scl = new Vector3();
    world.decompose(pos, quat, scl);
    group.position.copy(pos);
    group.quaternion.copy(quat);
    group.scale.copy(scl);
  }

  private changingVRSession = false;

  async toggleVRMode() {
    if (this.disposed || this.changingVRSession) return;
    this.changingVRSession = true;

    try {
      const activeSession = this.renderer.xr.getSession();
      if (activeSession) {
        await activeSession.end();
        return;
      }

      const session = await navigator.xr?.requestSession("immersive-vr", {
        requiredFeatures: ["local-floor"],
        optionalFeatures: ["mixed-reality-passthrough"],
      });
      if (!session) return;
      if (this.disposed) {
        await session.end();
        return;
      }

      let ended = false;
      session.addEventListener(
        "end",
        () => {
          ended = true;
          this.isVRMode = false;
          if (this.disposed) return;
          this.setVRMaterial(false, false);
          this.resetPolyTransform();
        },
        { once: true },
      );

      try {
        await this.renderer.xr.setSession(session);
      } catch (error) {
        if (!ended) await session.end().catch(console.error);
        throw error;
      }
      if (ended || this.disposed) return;

      this.isVRMode = true;
      this.vrCamera.aspect = window.innerWidth / window.innerHeight;
      this.vrCamera.updateProjectionMatrix();
      this.polyGroup.position.set(0, 0, -2);
      this.setVRMaterial(true, false);

      const passthrough = await this.requestPassthrough(session);
      if (!ended && !this.disposed) this.setVRMaterial(true, passthrough);
    } finally {
      this.changingVRSession = false;
    }
  }

  private async requestPassthrough(
    session: XRSession & { requestPassthrough?: () => Promise<void> },
  ) {
    if (session.requestPassthrough) {
      try {
        await session.requestPassthrough();
        return true;
      } catch (error) {
        console.warn("パススルーを有効化できませんでした。", error);
      }
    }
    return (
      session.environmentBlendMode === "additive" ||
      session.environmentBlendMode === "alpha-blend"
    );
  }

  private setVRMaterial(inVR: boolean, passthrough: boolean) {
    this.material.transparent = passthrough;
    this.material.uniforms.opacity.value = passthrough ? 0.85 : 1;
    this.material.depthWrite = !passthrough;
    this.material.side = inVR ? DoubleSide : FrontSide;
    this.material.needsUpdate = true;
    this.renderer.setClearAlpha(inVR && !passthrough ? 1 : 0);
  }

  async checkWebXRSupport() {
    try {
      return (await navigator.xr?.isSessionSupported("immersive-vr")) ?? false;
    } catch {
      return false;
    }
  }
}

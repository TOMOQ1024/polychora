// WebXR Type Definitions
declare global {
  interface XRSystem {
    isSessionSupported(mode: XRSessionMode): Promise<boolean>;
    requestSession(
      mode: XRSessionMode,
      options?: XRSessionInit,
    ): Promise<XRSession>;
  }

  interface Navigator {
    xr?: XRSystem;
  }

  interface XRSession {
    end(): Promise<void>;
  }

  type XRSessionMode = "inline" | "immersive-vr" | "immersive-ar";

  interface XRSessionInit {
    requiredFeatures?: string[];
    optionalFeatures?: string[];
  }
}

export {};

package com.studio3d.backend.engine;

import com.studio3d.backend.model.RenderRequest;

public interface RenderEngine {
    byte[] render(RenderRequest.RenderSettings settings, String sceneJson);
}

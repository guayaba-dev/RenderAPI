package com.studio3d.backend.engine;

import com.studio3d.backend.model.RenderRequest;
import org.springframework.stereotype.Component;

import java.nio.file.Path;
import java.nio.file.Paths;

@Component
public class CppEngineAdapter implements RenderEngine{
    static {
        Path soPath = Paths.get(System.getProperty("user.dir"))
                .getParent()
                .resolve("offScreenRender/lib/librender_bridge.so");
        System.load(soPath.toAbsolutePath().toString());
    }

    private native byte[] renderSceneNative(String sceneJson, int width, int height);

    @Override
    public byte[] render(RenderRequest.RenderSettings settings, String sceneJson) {
        return renderSceneNative(sceneJson, settings.getWidth(), settings.getHeight());
    }

}

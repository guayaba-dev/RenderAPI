package com.studio3d.backend.model;

import lombok.Data;

@Data
public class RenderRequest {
    private SceneData sceneData;
    private RenderSettings settings;

    @Data
    public static class RenderSettings {
        private int width = 1920;
        private int height = 1080;
        private int samples = 128;
        private String outputFormat = "png";
    }
}

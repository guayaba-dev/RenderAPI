package com.studio3d.backend.engine;

import com.studio3d.backend.model.RenderRequest;
import org.springframework.stereotype.Component;

@Component
public class CppEngineAdapter implements RenderEngine{

    @Override
    public byte[] render(RenderRequest.RenderSettings settings, String sceneJson) {
        // STUB: por ahora devuelve un PNG mínimo válido de 1x1 pixel
        try {
            // Crear un PNG válido de 100x100 pixels gris
            java.awt.image.BufferedImage img = new java.awt.image.BufferedImage(
                    100, 100, java.awt.image.BufferedImage.TYPE_INT_RGB
            );
            java.awt.Graphics2D g = img.createGraphics();
            g.setColor(java.awt.Color.GRAY);
            g.fillRect(0, 0, 100, 100);
            g.setColor(java.awt.Color.WHITE);
            g.drawString("STUB RENDER", 10, 50);
            g.dispose();

            java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
            javax.imageio.ImageIO.write(img, "png", baos);
            return baos.toByteArray();
        } catch (Exception e) {
            throw new RuntimeException("Error generando imagen stub", e);
        }
    }

    // Cuando tengas el motor C++ listo, este método llamará via gRPC o JNI
    private byte[] nativeRender(String sceneJson, int width, int height) {
        throw new UnsupportedOperationException("Native render no implementado aún");
    }

}

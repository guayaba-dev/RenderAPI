#pragma once
#include "window.h"
#include <entt.hpp>
#include <memory>

namespace Renderer {

extern std::weak_ptr<Window> windowPtr;
extern entt::entity activeCamera;

// FBO para offscreen rendering
extern unsigned int fbo;
extern unsigned int fboTexture;
extern unsigned int rbo;

extern int fboWidth;
extern int fboHeight;

void BeginDraw();
void EndDraw();

void genMatrix(entt::registry &world);
void drawMeshes(entt::registry &world);
void setActiveCamera(entt::entity &cam);

// Offscreen
void initFBO(int width, int height);
std::vector<unsigned char> capturePixels(int width, int height);

} // namespace Renderer

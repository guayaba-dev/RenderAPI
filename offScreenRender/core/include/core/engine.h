#pragma once

#include <entt.hpp>

#include "core/components.h"
#include "core/meshManager.h"
#include "core/shaderManager.h"
#include "core/textureManager.h"
#include "inputManager.h"
#include "renderer.h"
#include "system.h"
#include "window.h"
#include <GLFW/glfw3.h>
#include <iostream>
#include <memory>

class Engine {

  entt::registry world;
  std::shared_ptr<Window> windowPtr;

public:
  static inline MeshManager meshMag{};
  static inline TextureManager texMag{};
  static inline ShaderManager shaderMag{};

  entt::registry &getWorld() { return world; }

  // Modo interactivo normal
  void start() {
    windowPtr = std::make_shared<Window>();
    Renderer::windowPtr = std::shared_ptr<Window>(windowPtr);
    InputManager::init(windowPtr->getWindow());

    auto cam = getWorld().create();
    getWorld().emplace<CameraComponent>(cam);
    getWorld().emplace<TransformComponent>(cam);
    Renderer::setActiveCamera(cam);
  };

  // Modo offscreen para renderizado headless
  void startOffscreen(std::shared_ptr<Window> offscreenWindow) {
    windowPtr = offscreenWindow;
    Renderer::windowPtr = offscreenWindow;
    // No inicializa InputManager porque no hay ventana visible

    auto cam = getWorld().create();
    getWorld().emplace<CameraComponent>(cam);
    getWorld().emplace<TransformComponent>(cam);
    Renderer::setActiveCamera(cam);
  };

  void run() {
    float lastTime = glfwGetTime();

    while (!windowPtr->windowShouldClose()) {
      windowPtr->checkWindowShouldClose();

      float time = glfwGetTime();
      float dt = time - lastTime;
      lastTime = time;

      if (Renderer::activeCamera != entt::null) {
        auto &cam = world.get<CameraComponent>(Renderer::activeCamera);
        auto &camTransform =
            world.get<TransformComponent>(Renderer::activeCamera);
        System::cameraInput(cam, camTransform, dt);
        System::moveCamera(cam);
      }

      System::updateTransforms(dt, world);
      Renderer::genMatrix(world);
      Renderer::BeginDraw();
      Renderer::drawMeshes(world);
      Renderer::EndDraw();
    }
  };

  ~Engine() {
    shaderMag.clear();
    std::cerr << "Engine::Destrution\n";
  };
};

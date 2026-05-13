#pragma once

#include "inputManager.h"
#include <GLFW/glfw3.h>

class Window {

  int width = 800, height = 600;
  bool offscreen = false;

  GLFWwindow *window;
  void setProfile();
  void createWindow();
  void setGLAD();
  void setCallBacks();

public:
  Window(int width = 800, int height = 600);

  static Window *createOffscreen(int width = 1920, int height = 1080);

  static void windowSizeCallBack(GLFWwindow *window, int width, int height);

  GLFWwindow *getWindow() { return window; };

  bool windowShouldClose() { return glfwWindowShouldClose(window); }

  void checkWindowShouldClose() {
    if (InputManager::isKeyDown(GLFW_KEY_ESCAPE)) {
      glfwSetWindowShouldClose(window, true);
    }
  }

  bool isOffscreen() { return offscreen; }

  float getAspectRatio() { return (float)width / height; }

  int getWidth() { return width; }
  int getHeight() { return height; }

  ~Window();
};

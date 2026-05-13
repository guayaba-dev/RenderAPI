cmake_minimum_required(VERSION 3.16)

project(GameEngine)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Debug flags
if(CMAKE_BUILD_TYPE STREQUAL "Debug")
    add_compile_options(-fsanitize=address -fsanitize=undefined -g -Wall -O0)
    add_link_options(-fsanitize=address -fsanitize=undefined)
else()
    add_compile_options(-O2 -Wall -Wextra)
endif()

find_package(JNI REQUIRED)
find_package(OpenGL REQUIRED)
find_package(GLFW 3.3 QUIET)

# Core library
add_subdirectory(core)
# Vendor library
add_subdirectory(vendor)


# OpenGL + GLFW

add_library(render_bridge SHARED render_bridge.cpp)

target_include_directories(render_bridge
  PRIVATE
        ${CMAKE_CURRENT_SOURCE_DIR}
        ${JNI_INCLUDE_DIRS}
)

target_link_libraries(render_bridge 
 PUBLIC
 core
 vendor
 GL
 glfw
)

set_target_properties(render_bridge PROPERTIES
    LIBRARY_OUTPUT_DIRECTORY ${CMAKE_CURRENT_SOURCE_DIR}/lib
)








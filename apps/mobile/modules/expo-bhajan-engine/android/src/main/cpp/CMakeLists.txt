cmake_minimum_required(VERSION 3.22.1)
project(bhajanengine LANGUAGES CXX)
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
# Shared engine (also used by iOS): ../../../../cpp
set(ENGINE ${CMAKE_CURRENT_SOURCE_DIR}/../../../../cpp)
add_library(bhajanengine SHARED
  jni.cpp
  ${ENGINE}/dsp.cpp ${ENGINE}/analysis.cpp ${ENGINE}/synth.cpp ${ENGINE}/engine.cpp)
target_include_directories(bhajanengine PRIVATE ${ENGINE})
target_compile_options(bhajanengine PRIVATE -O2 -Wall)
target_link_libraries(bhajanengine log)
# Android 15+ devices use 16 KB memory pages
target_link_options(bhajanengine PRIVATE -Wl,-z,max-page-size=16384)

# Sia — Draw & Discover

Sia is a responsive prototype for children aged 6–12. Draw an object, confirm the
neural model's guess, learn in short cards and try a five-choice quiz.

## Run on GitHub Pages

This directory is the complete static site. Commit its contents to the root of
the public repository, including `.nojekyll`, and configure Settings → Pages →
Deploy from a branch → main / (root). All paths are relative to the project site.
The trained 345-category Quick Draw INT8 model and labels are included (4.55 MB).
Recognition takes place on the device in a Web Worker; a child needs no account,
installation, or API key. The service worker caches public assets after the
first successful online load, allowing offline recognition and instant lessons.
Phone/tablet portrait layout uses Draw and Learn panels; landscape/desktop shows
the scratch pad on the left and learning on the right.

## What is and is not included in the public MVP

- 345 learned drawing categories, with guesses and manual corrections.
- 25 authored, age-tailored offline topics, vocabulary help and quizzes.
- Dynamic lessons and quiz cards through the browser's built-in LanguageModel API
  when already available (an optional browser-managed download may be offered).
- GitHub Pages is static. It cannot run the previously tested local Ollama
  server. Native generative AI may be unavailable on iOS/iPadOS/Android and
  other browsers, so those devices have the 25 ready-made lessons. A hosted
  text-generation backend is a separate future upgrade; do not put API keys
  in this public repository.
- This is a testing prototype, not a child-safety or curriculum-validated release.
  Neural guesses and generated lessons may be wrong. No user accounts, analytics,
  drawing uploads, or storage of children's inputs are implemented in app code.
  Web hosting itself may process ordinary connection metadata.

## Model attribution

The original model weights and label data are from
KashifKhn/quickdraw-345-classifier (Apache 2.0), trained on Google Quick Draw
(CC BY 4.0). See model-data/NOTICE.txt and model-data/LICENSE-APACHE-2.0.txt.
Sia is not affiliated with Google or the model publisher.

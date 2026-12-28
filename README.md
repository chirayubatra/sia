# Sia - Draw & Discover

Sia is a responsive MVP for children aged 6-12. Drawing recognition runs on
the device; a free Cloudflare Workers AI tutor generates the learning cards
and five-choice quiz questions for approved topics.

## GitHub Pages

The static site is https://chirayubatra.github.io/sia/. Commit the contents of
this directory, including .nojekyll, to master / (root). The bundled 345-category
Quick Draw INT8 model runs in a Web Worker. No installation, account, API key,
or app store is required for learners. Phone/tablet portrait layout uses Draw
and Learn panels; desktop and landscape use two columns.

## Cloud AI tutor

The public site connects to https://sia-tutor.chirayu-arya.workers.dev. The
self-contained Cloudflare Worker source is cloud-worker.mjs. Deploy it as the
Worker's entrypoint with the Workers AI binding called AI. Optionally add a
free Workers KV namespace with binding COURSES to persist generated public
educational cards across regions. Keep the Workers Free plan: do not upgrade,
add a card, or place credentials in the public repo.

Only approved canonical topic names, age band, card number, and selected
words present in generated content are sent. The drawing, answer selections,
freeform personal text and any child identity remain on the device. No account
or analytics is implemented. Hosting may process ordinary connection metadata.

One card is generated at a time; the next is prefetched while the child reads.
Each card includes a more accessible restatement, vocabulary and a five-choice
question based on the card. Age bands 6-8, 9-10, 11-12 use 6/8/10 cards and
5/6/8 questions respectively. The server caches public cards and the browser
caches completed courses. The 25 authored instant courses remain available
when the free allowance is exhausted. The free AI quota is shared across
visitors and may run out.

This is an experimental learning MVP, not a curriculum- or child-safety-
validated release. AI can make errors; adult supervision is recommended.
Safety controls constrain the subject and output format but cannot guarantee
accuracy or appropriateness.

## Model attribution

The original model weights and label data are from KashifKhn/quickdraw-345-classifier
(Apache 2.0), trained on Google Quick Draw (CC BY 4.0).
See model-data/NOTICE.txt and model-data/LICENSE-APACHE-2.0.txt.
Sia is not affiliated with Google or the model publisher.

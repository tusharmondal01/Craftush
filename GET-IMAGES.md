# Get Images

Get Images is tool **05** at [craftush/Get Images](https://tusharmondal01.github.io/Craftush/get-images/). Contributors upload a TXT file or paste separate image prompts. The owner reviews the queue in Codex, generates images with native ImageGen, and receives one local folder per project.

## Separate from Image Generator 06

Get Images uses `/api/get-image-requests`, its own team access code, its own generator pairing, and the private queue instance `craftush-v17-get-images`. Image Generator 06 continues using `/api/image-requests` and its existing code, pairing, receipts and queue.

The owner sets the **Get Images team access code** in Admin. This is a shared invitation code suitable for a small team of around ten people; it does not create ten individual accounts or identify contributors independently. Contributors enter their names with each project. Sharing the Get Images code does not grant access to node 06 or the owner's private request archive.

`GET-IMAGES-CHECK` is the manual trigger for the configured owner Codex chat. It is **not** the website access code, an admin password or a generator credential. Sending it requests a Get Images queue check in that chat. Website submissions and the owner's **Use next** selection do not start image generation automatically.

## Submit a project

1. Open Get Images as **Team member** and enter the Get Images team code.
2. Enter your name and a track or project name. The project name becomes the finished folder name, subject to safe filename characters.
3. Upload a UTF-8 `.txt` file or paste your image prompts. Choose the separation format explicitly:
   - **One prompt per paragraph:** a blank line starts the next image prompt.
   - **Numbered prompts:** start each prompt with a distinct marker such as `1.`, `2.` or `Prompt 1:`. A prompt may contain several paragraphs.
   - **One prompt per line:** every non-empty line is a separate image prompt.
   - **All the text is one image prompt:** retain the entire text as one prompt.
4. Select **Preview image prompts**. Check the image count and every prompt. Editing the text or format clears the preview and requires a new preview.
5. Write the intended aspect ratio in each image prompt, then add optional shared style notes and a PNG, JPEG or WebP reference. Get Images has no project-wide width, height or aspect ratio. An individual prompt’s ratio takes precedence over shared style notes.
6. Submit the project. Each preview item becomes its own image request item, labelled `Image 001`, `Image 002`, and so on. Numbering markers and separator whitespace are removed; the remaining prompt text is kept independently rather than merged into a common prompt.

TXT files and pasted text are limited to 1 MB, with at most 200 prompts per project and 20,000 characters per prompt. The complete request must also fit the 1 MB brief limit. Split a larger project before submitting. Optional image references are limited to 5 MB.

For example, save the following as UTF-8 TXT and choose **One prompt per paragraph**:

```text
A cinematic photograph of a red fox crossing a quiet snowy forest at sunrise. Soft natural light, no text. Aspect ratio 16:9.

A studio photograph of a handmade blue ceramic cup on a warm cream background. Show the glaze texture, no text. Aspect ratio 9:16.
```

The preview must show **two image prompts**, each keeping its own aspect-ratio instruction. This project requests one landscape image and one portrait image. Choose numbered format instead if either image prompt needs multiple paragraphs. Review numbered text carefully when a prompt itself contains a numbered list.

### Per-image aspect ratios

Use the aspect ratio written in each individual prompt. One project may mix landscape, portrait, square and other ratios. The preview preserves that text and reminds the contributor that each image follows its own prompt; it does not guess ratios from numbers that could instead be times or other scene content.

Get Images requests use `aspectPolicy: "prompt"` and do not submit common width or height values. The owner must not add a shared output size or a common ratio to the generation instructions. Each image’s aspect-ratio instruction also takes precedence over shared style notes. When a prompt does not specify a ratio, leave it unspecified instead of injecting a project-wide default. Preserve native originals and record their actual pixel dimensions; do not resize or crop them automatically to enforce a common size.

Contributors receive an acknowledgement for the current submission and can stop its remaining work during that page session. The archive, project details and completion receipts are private to the owner. Finished images are saved locally and shared by the owner; new generated images are not uploaded to Craftush.

## One-time owner connection

After the Get Images backend and page are deployed:

1. Open the Get Images page as **Studio owner** using the existing admin password.
2. Create the Get Images connection file and download **`craftush-get-images-generator-connection.json`**.
3. Configure this file in the intended owner Codex chat using a **separate Get Images state directory**. It contains a scoped queue credential: keep it private and outside Git, public outputs and shared team folders. It contains no image provider key.

Do not replace the node 06 connection file or reuse its state directory. In particular, do not repoint, re-pair, overwrite or modify the existing `D:\Craftush` setup, scripts, images or receipts. Its manual workflow remains separate.

The following PowerShell examples run from this repository checkout, **not** from `D:\Craftush`. They use a separate sibling folder named `get-images-owner`. The owner may choose another private absolute location before setup; keep that choice consistent for every later command.

```powershell
$GetImagesRoot = [System.IO.Path]::GetFullPath((Join-Path (Get-Location).Path '..\get-images-owner'))
$GetImagesState = Join-Path $GetImagesRoot 'state'
$GetImagesOriginals = Join-Path $GetImagesRoot 'originals'
$GetImagesOutput = Join-Path $GetImagesRoot 'deliveries'
$GetImagesConnection = Join-Path $GetImagesRoot 'craftush-get-images-generator-connection.json'
```

Place the downloaded Get Images connection file at `$GetImagesConnection`, then configure it once:

```powershell
node scripts/imagegen-bridge.mjs configure --state-dir "$GetImagesState" --file "$GetImagesConnection"
node scripts/imagegen-bridge.mjs status --state-dir "$GetImagesState"
```

`configure` secures a new private credential container and stores a public identity pointer in the selected state directory. `status` reads generator status; it does not claim a job or authorize generation. Reconnecting on the website replaces only Get Images pairing and may leave already-started work needing review. Preserve the original receipts and resolve that work before generating again.

## Manual owner generation and delivery

Keep automatic checking paused. The website and transport scripts do not call an image provider. No Runware or other paid image API key is needed for this flow. The owner explicitly requests work in the configured chat; that chat invokes native ImageGen one image at a time. Keep generation serial across Get Images and node 06.

1. Send `GET-IMAGES-CHECK` in the configured owner chat. Inspect the Get Images queue and any unfinished local receipts first. In the owner archive, use **Use next** when choosing a queued project. Pin the manual workflow to that project's actual request UUID; do not silently move to another request.
2. Check current connection and local request progress:

   ```powershell
   node scripts/imagegen-bridge.mjs status --state-dir "$GetImagesState"
   node scripts/imagegen-bridge.mjs request-status --state-dir "$GetImagesState"
   ```

3. Set the actual selected request UUID and prepare one group of up to ten jobs. This claims work and saves local recovery state, but grants no permission to invoke ImageGen yet:

   ```powershell
   $GetImagesRequestId = '<actual selected request UUID>'
   node scripts/imagegen-bridge.mjs prepare-batch --state-dir "$GetImagesState" --result-dir "$GetImagesOriginals" --request "$GetImagesRequestId"
   ```

4. Preserve the returned batch UUID, job UUIDs, exact prompts, each prompt’s aspect-ratio instructions, style notes and authenticated local reference paths. Never override individual prompt ratios with a project-wide size or shared style note. Set the returned batch UUID and request its single fresh start acknowledgement:

   ```powershell
   $GetImagesBatchId = '<actual prepared batch UUID>'
   node scripts/imagegen-bridge.mjs start-batch --state-dir "$GetImagesState" --result-dir "$GetImagesOriginals" --batch "$GetImagesBatchId"
   ```

   Invoke native ImageGen only after this response grants `canGenerate: true` for the expected jobs with a fresh acknowledged start. Generate each job exactly once, serially, using its individual prompt, that prompt’s requested aspect ratio, shared style notes and references. Do not prepend a common width, height or aspect ratio. Preserve every real native result path and attempt receipt. A duplicate, lost or uncertain acknowledgement is not permission for another attempt.

5. Create a local manifest using the **actual** batch UUID, every started job UUID, and the exact absolute paths returned by native generation. This example is a schema illustration, not a generation receipt:

   ```json
   {
     "batchId": "<actual prepared batch UUID>",
     "images": [
       { "jobId": "<actual first job UUID>", "imagePath": "C:\\absolute\\native-first-result.png" },
       { "jobId": "<actual second job UUID>", "imagePath": "C:\\absolute\\native-second-result.png" }
     ]
   }
   ```

   Include each started job exactly once. Save it at a private local path and stage it:

   ```powershell
   $GetImagesManifest = '<absolute path to the actual batch manifest JSON>'
   node scripts/imagegen-bridge.mjs stage-batch --state-dir "$GetImagesState" --result-dir "$GetImagesOriginals" --manifest "$GetImagesManifest"
   node scripts/imagegen-bridge.mjs request-status --state-dir "$GetImagesState"
   ```

   Staging preserves the original image bytes and acknowledges only filenames, types, sizes and fingerprints to Craftush. It uploads no generated image bytes. Each native file must fit the existing 5 MB limit. `stage-batch` automatically performs the metadata acknowledgement for local-folder delivery. If that acknowledgement was interrupted, reconcile it using the saved manifest and, when indicated, `defer-batch`; do not invoke ImageGen again:

   ```powershell
   node scripts/imagegen-bridge.mjs defer-batch --state-dir "$GetImagesState" --result-dir "$GetImagesOriginals"
   ```

6. After that group is acknowledged, repeat `prepare-batch` with the **same** request UUID for the next group, followed by its own fresh start and staging. Preserve the same state and originals directories throughout. A finished group is never regenerated.
7. When all requested originals are staged and the request is ready to finalize, finish the project folder:

   ```powershell
   node scripts/imagegen-bridge.mjs finalize-folder --state-dir "$GetImagesState" --result-dir "$GetImagesOriginals" --request "$GetImagesRequestId" --output-root "$GetImagesOutput"
   node scripts/imagegen-bridge.mjs request-status --state-dir "$GetImagesState"
   ```

   The folder contains the project's accepted originals under the item titles, plus `_Craftush-Manifest.json`. Folder and filenames are checked for Windows safety and collisions; an unrelated existing folder is not overwritten. The completion acknowledgement sends metadata only. Report the actual folder path and completion state in the owner chat.

Stop and retain all originals if a result is missing, moderated, uncertain, cancelled, oversized or inconsistent with its receipt. Do not invent receipts, silently resize results, restart an uncertain native attempt or automatically retry a moderation failure. Use the existing reviewed recovery flow when necessary. An interrupted local delivery resumes from the saved original bytes and receipts rather than generating replacements. Keep the local originals and state after delivery; they are the recovery history.

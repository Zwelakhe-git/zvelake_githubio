# RVC voice training guide

Dec 23, 2026 · @Звелаке

## Overview

This guide installs the RVC WebUI on Windows, trains a voice model from your own recordings and converts audio with it. Every command, version pin and fix below was tested on 2026-12-23 on an RTX 3050 Laptop GPU; RVC needs old package versions, so follow the pins exactly.

| Path | What it holds |
| --- | --- |
| `F:\github\RVC` | The cloned RVC WebUI repo; run every command from here |
| `F:\venv310` | Python 3.10 virtual environment for RVC |
| `F:\python\Python310` | Python 3.10 itself |
| `F:\github\RVC\dataset\<name>` | Training recordings, one folder per voice |
| `F:\github\RVC\assets\weights` | Voice models (`.pth`) shown in the voice dropdown |
| `F:\github\RVC\logs\<name>` | Training data, checkpoints and the voice’s index (`added_…index`) |
| `F:\github\RVC\assets\hubert`, `rmvpe`, `pretrained_v2` | Base models RVC needs to run and train |

## Fresh install on a new computer

RVC only installs on Python 3.10 with an NVIDIA GPU driver, Git and ffmpeg present. Run everything in PowerShell.

1. Install the tools (winget shows download progress):

   ```powershell
   winget install Python.Python.3.10 --location "F:\python\Python310"
   winget install Git.Git
   winget install Gyan.FFmpeg
   ```

   Close and reopen PowerShell, then check: `py -0p` lists 3.10, `ffmpeg -version` prints a version, `nvidia-smi` shows the GPU.
2. Clone RVC and create the venv:

   ```powershell
   cd F:\github
   git clone https://github.com/RVC-Project/Retrieval-based-Voice-Conversion-WebUI RVC
   py -3.10 -m venv F:\venv310
   F:\venv310\Scripts\activate
   python --version          # must print 3.10.x
   python -m pip install "pip<24.1"
   ```

   Never upgrade pip in this venv: pip 24.1 and newer reject fairseq’s dependencies.
3. Install the requirements, then the version pins RVC needs:

   ```powershell
   cd F:\github\RVC
   $env:PIP_CACHE_DIR = "F:\github\RVC\.pip-cache"
   pip install -r requirements.txt
   pip install "setuptools<70" "gradio_client==0.2.7" "matplotlib<3.10" "httpx<0.28"
   ```
4. Install the CUDA build of PyTorch from downloaded files. The requirements step pulls a CPU-only torch; this replaces it. Downloading the files with curl avoids pip’s out-of-memory crash on the 2.5 GB wheel.

   ```powershell
   mkdir wheels
   curl.exe -L -o wheels\torch-2.1.2+cu121-cp310-cp310-win_amd64.whl "https://download-r2.pytorch.org/whl/cu121/torch-2.1.2%2Bcu121-cp310-cp310-win_amd64.whl"
   curl.exe -L -o wheels\torchaudio-2.1.2+cu121-cp310-cp310-win_amd64.whl "https://download-r2.pytorch.org/whl/cu121/torchaudio-2.1.2%2Bcu121-cp310-cp310-win_amd64.whl"
   pip install --force-reinstall --no-deps --no-cache-dir wheels\torch-2.1.2+cu121-cp310-cp310-win_amd64.whl wheels\torchaudio-2.1.2+cu121-cp310-cp310-win_amd64.whl
   python -c "import torch; print(torch.__version__, torch.cuda.is_available())"
   ```

   Wait for the last command to print `2.1.2+cu121 True`. Anything else means torch is wrong; see Troubleshooting.
5. Free about 2.5 GB once torch works:

   ```powershell
   pip cache purge
   Remove-Item -Recurse wheels
   ```

## Base model downloads

RVC needs four base files, and an interrupted download breaks it silently, so check every size after downloading. Run from `F:\github\RVC`:

```powershell
$hf = "https://huggingface.co/lj1995/VoiceConversionWebUI/resolve/main"
curl.exe -L -C - -o assets\hubert\hubert_base.pt "$hf/hubert_base.pt"
curl.exe -L -C - -o assets\rmvpe\rmvpe.pt "$hf/rmvpe.pt"
curl.exe -L -C - -o assets\pretrained_v2\f0G40k.pth "$hf/pretrained_v2/f0G40k.pth"
curl.exe -L -C - -o assets\pretrained_v2\f0D40k.pth "$hf/pretrained_v2/f0D40k.pth"
Get-ChildItem assets\hubert\hubert_base.pt, assets\rmvpe\rmvpe.pt, assets\pretrained_v2\f0*40k.pth | Select-Object Name, Length
```

`-C -` resumes a cut-off download instead of restarting it; run the same line again until the size matches.

| File | Exact size (bytes) | Needed for |
| --- | --- | --- |
| `hubert_base.pt` | 189,507,909 | Everything |
| `rmvpe.pt` | 181,184,272 | Converting and training (pitch) |
| `f0G40k.pth` | 73,106,273 | Training |
| `f0D40k.pth` | 142,875,703 | Training |

For a ready-made test voice, the official RVC demo voices are at [licyk/rvc-model](https://huggingface.co/licyk/rvc-model/tree/main/voices):

```powershell
$v = "https://huggingface.co/licyk/rvc-model/resolve/main/voices"
curl.exe -L -o assets\weights\kikiV1.pth "$v/kikiV1/kikiV1.pth"
curl.exe -L -o logs\kikiV1.index "$v/kikiV1/kikiV1.index"
```

## Starting the WebUI

Start RVC from PowerShell with the venv active, and keep that window open the whole session:

```powershell
cd F:\github\RVC
F:\venv310\Scripts\activate
python infer-web.py --port 7897
```

1. Wait until the terminal prints the local URL.
2. Open http://localhost:7897 in the browser. The interface follows the system language (Russian here).
3. Leave the terminal visible. The page only ever shows a red “Error”; the real message and all training progress print in the terminal.
4. To stop RVC, press `Ctrl+C` in the terminal. Stop it before any `pip install`, or Windows locks the files and the install breaks.

## Training a voice model

A model needs 10–30 minutes of clean speech from one speaker; 47 seconds trains, but sounds rough. Do the steps in order on the "Обучение модели" (model training) tab, and finish each wait before the next click.

1. **Prepare the audio.** Record in a quiet room with one mic, reading aloud; WAV is better than MP3. Run noisy files through vocal-splitter. Copy only these files into `F:\github\RVC\dataset\<name>`.
2. **Step 1, configure.** Type a new name in "Название модели" (model name). Leave the defaults: `40k`, pitch `true`, version `v2`. There is no button here.
3. **Step 2A, process the audio.** Paste `F:\github\RVC\dataset\<name>` into the dataset path box.
   - Click **"Обработать данные"** (process data).
   - Wait until `logs\<name>\preprocess.log` ends with `end preprocess` (under a minute for short audio).
4. **Step 2B, extract features.** Leave the defaults: GPU `0`, method `rmvpe_gpu`, processes `0-0`.
   - Click **"Извлечь черты"** (extract features).
   - Wait until the terminal or `logs\<name>\extract_f0_feature.log` shows `all-feature-done` (about 1–2 minutes per 10 minutes of audio).
5. **Step 3, set the training options.**
   - Save every: `50` (use `25` for long runs you want to test early).
   - Total epochs: `200` for about 10 minutes of audio; `300`–`500` for 30 minutes or more.
   - Batch size: `4` on an RTX 3050; drop to `2` on “CUDA out of memory”.
   - Only latest .ckpt: **Да** (yes). Cache in GPU: **Да** only if the audio is under 10 minutes. Save small model each time: **Да**.
   - Leave the pretrained paths at `assets/pretrained_v2/f0G40k.pth` and `f0D40k.pth`.
6. **Train the model.**
   - Click **"Обучить модель"** (train model).
   - Ignore the red “Error” the page may show; watch the terminal for `====> Epoch: N` lines instead.
   - Wait for the last epoch. Each epoch took about 25 seconds on 47 seconds of audio, so 200 epochs took about 1.5 hours. Keep the terminal open; closing it stops training.
   - Test checkpoints appear in `assets\weights` as `<name>_e50_…pth` at every save point; the final model is `assets\weights\<name>.pth`.
7. **Build the index.** This runs on the CPU, so it can run during training.
   - Click **"Обучить индекс черт"** (train index).
   - Wait until `logs\<name>\added_IVF…_<name>_v2.index` exists (seconds for short audio).

Do not use "Обучение в одно нажатие" (one-click training): it runs every step at once and hides which one failed.

## Converting audio with a model

Conversion happens on the "Изменение голоса" (voice conversion) tab and takes a few seconds per clip.

1. Click **"Обновить список голосов и индексов"** (refresh voices and indexes).
2. Pick the model in "Желаемый голос" (target voice). Wait a few seconds until the pitch slider appears beside it.
3. Pick the matching `added_…index` in the auto-found index list.
4. Type the full path of the audio to convert, for example `F:\audio\my_voice.wav`.
5. Set the pitch: `0` for your own voice, `+12` for a male voice into a female model, `-12` the other way.
6. Click **"Преобразовать"** (convert). Wait until "Статистика" (statistics) shows `Success.`
7. Download the result from the player’s three-dot menu.

| Problem | Setting to change |
| --- | --- |
| Metallic or robotic voice | Lower "Соотношение поиска черт" (index ratio) from 0.75 to about 0.5 |
| Harsh s and sh sounds | Lower the protect value from 0.33 to about 0.2 |
| Voice too high or too low | Change the pitch by a few semitones |
| Final model sounds worse than an early one | Use the `_e50` or `_e100` checkpoint instead |

The page keeps a broken state after any error. Press F5 before trying again.

## Training on a rented GPU

Train on a rented GPU when the dataset is 20 minutes or longer; the laptop’s 4 GB GPU spills into system RAM and slows to about 25 seconds per epoch. Only training moves to the server: the finished `.pth` and index come back to `F:\github\RVC` and convert on the laptop as usual.

[qudata.ai](https://qudata.ai) bills per minute and is paid with ЮMoney or CryptoCloud (300 ₽ minimum deposit). An RTX 3090 (24 GB) was listed at 22.48 ₽/h on 2026-12-23. Billing runs while the instance is on, so stop it as soon as the files are downloaded.

1. **Rent the server.** Pick an RTX 3090 and a ready-made Ubuntu image with CUDA. Wait until the instance shows as running, then copy its IP, SSH port and user from the quick-connect button.
2. **Connect from PowerShell.** Replace the IP, port and user with the server’s values:

   ```powershell
   ssh -p <port> root@<server-ip>
   ```

   Wait for the Linux prompt (`root@...:~#`). All commands up to step 7 run there.
3. **Install the tools and Python 3.10.** tmux keeps training alive if the SSH connection drops.

   ```bash
   apt update && apt install -y git ffmpeg tmux build-essential curl
   curl -LsSf https://astral.sh/uv/install.sh | sh
   source $HOME/.local/bin/env
   uv venv --seed --python 3.10 ~/venv310
   source ~/venv310/bin/activate
   python --version          # must print 3.10.x
   python -m pip install "pip<24.1"
   ```
4. **Install RVC.** On Linux the normal torch 2.1.2 from PyPI is already the CUDA 12.1 build, so no wheel workaround is needed. Install torch first so fairseq does not pull another version.

   ```bash
   git clone https://github.com/RVC-Project/Retrieval-based-Voice-Conversion-WebUI ~/RVC
   cd ~/RVC
   pip install torch==2.1.2 torchaudio==2.1.2
   pip install -r requirements.txt
   pip install "setuptools<70" "gradio_client==0.2.7" "matplotlib<3.10" "httpx<0.28"
   python -c "import torch; print(torch.__version__, torch.cuda.is_available())"
   ```

   Wait for `2.1.2+cu121 True` (or `2.1.2 True`) before going on.
5. **Download the base models.** Same files and sizes as in Base model downloads:

   ```bash
   hf=https://huggingface.co/lj1995/VoiceConversionWebUI/resolve/main
   curl -L -C - -o assets/hubert/hubert_base.pt $hf/hubert_base.pt
   curl -L -C - -o assets/rmvpe/rmvpe.pt $hf/rmvpe.pt
   curl -L -C - -o assets/pretrained_v2/f0G40k.pth $hf/pretrained_v2/f0G40k.pth
   curl -L -C - -o assets/pretrained_v2/f0D40k.pth $hf/pretrained_v2/f0D40k.pth
   ls -l assets/hubert/hubert_base.pt assets/rmvpe/rmvpe.pt assets/pretrained_v2/f0*40k.pth
   ```
6. **Upload the dataset.** In a second PowerShell window on the laptop:

   ```powershell
   ssh -p <port> root@<server-ip> "mkdir -p ~/RVC/dataset"
   scp -P <port> -r F:\github\RVC\dataset\<name> root@<server-ip>:~/RVC/dataset/
   ```

   Wait for scp to list every file at 100%. Note scp takes a capital `-P` for the port.
7. **Start the WebUI inside tmux** on the server:

   ```bash
   tmux new -s rvc
   source ~/venv310/bin/activate && cd ~/RVC
   python infer-web.py --port 7897 --noautoopen
   ```

   Wait until it prints the local URL. To leave it running, press `Ctrl+B` then `D`; `tmux attach -t rvc` brings the terminal back.
8. **Open the WebUI on the laptop through a tunnel.** In a laptop PowerShell window, leave this running:

   ```powershell
   ssh -p <port> -L 7897:localhost:7897 root@<server-ip>
   ```

   Then open http://localhost:7897. Stop the local WebUI first if it is running, or the ports clash.
9. **Train.** Follow Training a voice model, with two changes: the dataset path is `/root/RVC/dataset/<name>`, and on a 24 GB GPU the batch size can be `8`–`12` with GPU caching set to **Да** (yes). Watch the epochs in the tmux terminal. Click **"Обучить индекс черт"** (train index) too.
10. **Download the results** to the laptop once the last epoch finishes:

    ```powershell
    scp -P <port> root@<server-ip>:~/RVC/assets/weights/<name>.pth F:\github\RVC\assets\weights\
    scp -P <port> "root@<server-ip>:~/RVC/logs/<name>/added_*.index" F:\github\RVC\logs\
    ```

    Check both files are on F:, then the model appears after "Обновить список голосов и индексов" (refresh voices and indexes) in the local WebUI.
11. **Stop or delete the instance** in the qudata.ai account. Deleting it erases the server’s RVC install, so keep it stopped instead if another training run is coming soon (check whether stopped instances are charged for storage).

## Troubleshooting

Every error below happened during the first setup, and each has a tested fix. Find the error text from the terminal in the first column.

| Error in the terminal | Cause | Fix |
| --- | --- | --- |
| `only versions >=3.7,<3.11 are supported` (numba) or `No matching distribution found for torch==2.1.2` | Wrong venv active (Python 3.12) | `deactivate`, then `F:\venv310\Scripts\activate`; check `python --version` prints 3.10 |
| `No matching distribution found for flit_core` | `--index-url` made pip fetch helper packages from PyTorch’s server | Install torch from downloaded wheels with `--no-deps` (Fresh install, step 4) |
| `torch.cuda.is_available()` prints `False`, version ends `+cpu` | fairseq pulled a CPU-only torch | Reinstall torch from the wheels with `--force-reinstall --no-deps` |
| `MemoryError` while pip reads torch | pip loads the 2.5 GB cached wheel into memory | Use `--no-cache-dir` and the curl-downloaded wheel |
| `No module named 'pkg_resources'` | setuptools 70 and newer dropped it | `pip install "setuptools<70"` |
| `cannot import name 'media_data' from 'gradio_client'` | gradio\_client too new for gradio 3.34 | `pip install "gradio_client==0.2.7"` |
| Error mentioning `proxies` or `httpx` | httpx too new for gradio 3.34 | `pip install "httpx<0.28"` |
| `failed reading zip archive: failed finding central directory` | A model file download was cut off | Compare sizes with the Base model downloads table; rerun its curl line with `-C -` |
| `'FigureCanvasAgg' object has no attribute 'tostring_rgb'` | matplotlib 3.10 removed that function | Stop the WebUI, then `pip install "matplotlib<3.10"` |
| `[WinError 5]` access denied during pip install | The running WebUI locks the package files | `Ctrl+C` the WebUI, delete the leftover `~package` folder in `F:\venv310\Lib\site-packages`, reinstall |
| `CUDA out of memory` during training | Batch size too large for the GPU | Set batch size to `2` and train again |

These terminal lines look alarming but are harmless: `ConnectionResetError [WinError 10054]`, `[c10d] client socket has failed to connect`, `weight_norm is deprecated`, `Grad strides do not match` and `lr_scheduler.step() before optimizer.step()`.

Before any reinstall, check the current state with `pip show <package>` and `python -c "import torch; print(torch.__version__, torch.cuda.is_available())"`.

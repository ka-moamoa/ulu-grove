"""Run 4 regional research trajectories during Hone, adapted from Tideway's Mini exporter."""
import argparse
import hashlib
import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import torch
from transformers import WeatherNext2FeatureExtractor, WeatherNext2ForWeatherForecasting

REPO = 'https://huggingface.co/weathernext-community/weathernext2-mini'
REV = 'd6dc14db73874d36285b9cfd34c4e1fd8723605c'
FILES = {
    'attention_mask.safetensors':'199e8cf14d174cc646089efcb0c92df1f9dbef5f7a5947a2a965f6ea4482a70f',
    'config.json':'a785c3edcbe23e71b026d2f48e6ea49b361dd577841b0697484a33d982a827d8',
    'generation_config.json':'1ca6d396d3b1f69de45a59cc3b9d90a59ef0e8e72cc7e05cee1eaedecfddedfa',
    'model.safetensors':'b409c80bf643dd363d67c58795fb6bbc1c95a846ee2519da7dbf724b3f6fbd0f',
    'preprocessor_config.json':'ffba14382700c46dea5991497903e8340b3078962bf7fd87c9a4da0649466a50',
}


def checkpoint(folder, download=False):
    folder.mkdir(exist_ok=True, parents=True)
    for name, digest in FILES.items():
        path = folder / name
        if not path.exists() and download:
            subprocess.run(['curl', '--fail', '--location', '--silent', '--show-error',
                            '--retry', '2', '--max-time', '180',
                            f'{REPO}/resolve/{REV}/{name}', '-o', str(path)], check=True)
        if not path.exists() or hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise ValueError(f'Check {path}. Use --download for missing files.')


POINTS = [(20, -155), (20, -156), (19, -155), (19, -156)]
SEEDS = range(7, 11)
N_STEPS = 6
INIT = '2024-08-24T18:00:00Z'


def run(args):
    torch.set_num_threads(args.threads)
    checkpoint(args.weights, args.download)
    processor = WeatherNext2FeatureExtractor.from_pretrained(str(args.weights), local_files_only=True)
    model = WeatherNext2ForWeatherForecasting.from_pretrained(str(args.weights), local_files_only=True).eval()
    with np.load(args.input, allow_pickle=False) as fields:
        stamp = int(fields['init'])
        state = {k: fields[k] for k in processor.input_variables if k not in processor.forcing_variables}
    if datetime.fromtimestamp(stamp, tz=timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ') != INIT:
        raise ValueError('This experiment requires the specified historical initialization.')
    if processor.time_step_hours != 6 or processor.num_input_timesteps != 2:
        raise ValueError('Expected two conditioning frames six hours apart.')
    state.update(processor.compute_forcings(np.array([[stamp - 21600, stamp]])))
    points = [{'lat': lat, 'lon': lon, 'members': []} for lat, lon in POINTS]
    for seed in SEEDS:
        print('Simulating seed', seed, flush=True)
        out = model.generate(
            state=state, feature_extractor=processor,
            seconds_since_epoch=np.array([stamp + 21600], dtype=np.int64),
            num_steps=N_STEPS, num_members=1, batch_size=1,
            generator=torch.Generator().manual_seed(seed))
        if len(out.forecasts) != N_STEPS:
            raise ValueError('Expected six complete forecast frames.')
        for point in points:
            # 1 degree, -90..90 latitudes, east longitude 0..359.
            i, j = point['lat'] + 90, point['lon'] % 360
            traj = []
            for step, frame in enumerate(out.forecasts, start=1):
                u, v, rain = [float(frame[k][0, i, j]) for k in
                              ('10m_u_component_of_wind', '10m_v_component_of_wind',
                               'total_precipitation_6hr')]
                if not np.isfinite([u, v, rain]).all():
                    raise ValueError('Non-finite model value.')
                # Winds are m/s at valid time. Accumulations are over the previous 6 h.
                traj.append([6*step, round(u, 4), round(v, 4), round(max(0., 1000*rain), 4)])
            point['members'].append(traj)
            print(point['lat'], point['lon'], traj, flush=True)
        del out
    temp = args.out.with_suffix('.part')
    temp.write_text(json.dumps({'init': INIT, 'points': points}, allow_nan=False) + '\n')
    temp.replace(args.out)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, default=Path('.data/initial.npz'))
    parser.add_argument('--weights', type=Path, default=Path('.data/mini'))
    parser.add_argument('--download', action='store_true', help='Fetch missing files, about 320 MB.')
    parser.add_argument('--out', type=Path, default=Path('hone.json'))
    parser.add_argument('--threads', type=int, default=5)
    args = parser.parse_args()
    if args.threads < 1:
        parser.error('Thread count must be positive.')
    run(args)

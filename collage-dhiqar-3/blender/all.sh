#!/bin/sh
# Renders every prop at full size, about forty minutes on four processor cores.   PY=python-with-bpy sh all.sh
cd "$(dirname "$0")"; PY=${PY:-python3}
$PY envelope.py; $PY seats.py && $PY lamps.py; $PY car.py; $PY bulb.py; $PY mics.py; $PY calendar_block.py 21 20 19 18 17 16 15; $PY dice.py 0 54; $PY door.py 0 48

"""Calcolo in parallelo, uguale su Windows e su Linux. Lo usano simula.py e verifica.py; va importato prima di numpy."""
import os
os.environ['OPENBLAS_NUM_THREADS']='1'                                          # vale per i processi figli: il calcolo e' gia' diviso tra loro
from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context
QUANTI=4
def processi():
    """processi avviati da zero anche su Linux: copiarli dal principale ("fork") puo' bloccare le librerie di calcolo"""
    return ProcessPoolExecutor(min(QUANTI,os.cpu_count() or 1),mp_context=get_context('spawn'))

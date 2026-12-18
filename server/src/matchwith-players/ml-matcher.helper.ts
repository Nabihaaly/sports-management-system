import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

export interface MlCandidatePayload {
  user_id: string;
  sport: string;
  area_a: string;
  area_b: string;
  same_area: number;
  distance_km: number;
  skill_level_a: string;
  skill_level_b: string;
  skill_num_a: number;
  skill_num_b: number;
  skill_diff: number;
  skill_avg: number;
  avail_a_hour: number;
  avail_b_hour: number;
  is_peak_evening: number;
  time_overlap_mins: number;
  start_diff_mins: number;
  budget_a_pkr: number;
  budget_b_pkr: number;
  per_player_share_pkr: number;
  budget_diff_pkr: number;
  min_budget_vs_share_ratio: number;
  are_friends: number;
}

export interface MlScoredCandidate {
  user_id: string;
  ml_score: number;
  ml_probability?: number;
  rank?: number;
}

export interface MlScoreResponse {
  results: MlScoredCandidate[];
}

export function resolveMlPlayerMatchingDir(): string {
  const candidates = [
    path.resolve(process.cwd(), 'ml-player-matching'),
    path.resolve(process.cwd(), 'server', 'ml-player-matching'),
    path.resolve(__dirname, '../../ml-player-matching'),
    path.resolve(__dirname, '../../../ml-player-matching'),
    path.resolve(__dirname, '../../../../ml-player-matching'),
  ];

  const found = candidates.find((dir) =>
    fs.existsSync(path.join(dir, 'score_json.py')),
  );

  if (!found) {
    throw new Error(
      `score_json.py not found in any expected directory: ${candidates.join(', ')}`,
    );
  }

  return found;
}

export function resolveMatcherModelPath(mlDir: string): string {
  const modelPath = path.join(mlDir, 'artifacts', 'matcher_model.joblib');
  if (!fs.existsSync(modelPath)) {
    throw new Error(`matcher_model.joblib not found at: ${modelPath}`);
  }
  return modelPath;
}

export function scoreCandidatesWithMl(
  candidates: MlCandidatePayload[],
  topK = 10,
  pythonBin = process.env.PYTHON_BIN || 'python',
): Promise<MlScoredCandidate[]> {
  return new Promise((resolve, reject) => {
    if (!candidates.length) {
      resolve([]);
      return;
    }

    let mlDir: string;
    let modelPath: string;
    try {
      mlDir = resolveMlPlayerMatchingDir();
      modelPath = resolveMatcherModelPath(mlDir);
    } catch (err) {
      reject(err);
      return;
    }

    const scriptPath = path.join(mlDir, 'score_json.py');
    const payload = JSON.stringify({
      model_path: modelPath,
      top_k: topK,
      candidates,
    });

    const child = spawn(pythonBin, [scriptPath], {
      cwd: mlDir,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8');
    });

    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });

    child.on('error', (err) => {
      reject(new Error(`Failed to spawn Python scorer: ${err.message}`));
    });

    child.on('close', (code) => {
      if (code !== 0) {
        reject(
          new Error(
            `score_json.py exited with ${code}: ${stderr.trim() || 'Unknown Python error'}`,
          ),
        );
        return;
      }

      try {
        const parsed = JSON.parse(stdout) as MlScoreResponse | MlScoredCandidate[];
        if (Array.isArray(parsed)) {
          resolve(parsed);
          return;
        }
        resolve(Array.isArray(parsed.results) ? parsed.results : []);
      } catch (parseErr) {
        reject(
          new Error(
            `Invalid JSON from score_json.py: ${(parseErr as Error).message}. Output: ${stdout}`,
          ),
        );
      }
    });

    child.stdin.write(payload);
    child.stdin.end();
  });
}
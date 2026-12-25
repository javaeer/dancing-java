#!/usr/bin/env bash
# Reproducible local runner for Dancing Java diagnostic rule evidence (B1/B2/B5/B6/B7/B8/B9).
# Mirrors .github/workflows/verify-rules.yml so maintainers/contributors can archive raw logs locally.
# Usage:
#   bash scripts/verify-local.sh          # Docker + OpenJDK 21 (B1, B2, B5, B6, B7, B9)
#   bash scripts/verify-local.sh --mysql  # Also run B8 (MySQL 8.0 DDL ALGORITHM)

set -euo pipefail

RUN_MYSQL=false
if [ "${1:-}" = "--mysql" ]; then
  RUN_MYSQL=true
fi

OUT_DIR="docs/evidence"
mkdir -p "$OUT_DIR"

if ! command -v docker >/dev/null 2>&1; then
  echo "[verify-local] 未检测到 docker，请先安装并启动 Docker，或直接在 GitHub Actions 中触发 verify-rules.yml。" >&2
  exit 1
fi

TMP_WORK="$(mktemp -d)"
cleanup() {
  docker rm -f b1-shell b1-exec b6-shell b6-exec b8-mysql >/dev/null 2>&1 || true
  rm -rf "$TMP_WORK"
}
trap cleanup EXIT

STAMP="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
echo "[verify-local] 开始采集（UTC: $STAMP）..."

cat <<'EOF' > "$TMP_WORK/SigDemo.java"
public class SigDemo {
  public static void main(String[] args) throws Exception {
    Runtime.getRuntime().addShutdownHook(new Thread(() -> {
      System.out.println("SHUTDOWN_HOOK_FIRED");
    }));
    System.out.println("PID=" + ProcessHandle.current().pid());
    Thread.sleep(60000);
  }
}
EOF

docker run --rm -v "$TMP_WORK:/work" eclipse-temurin:21-jdk-jammy javac /work/SigDemo.java

# B1
docker run -d --name b1-shell -v "$TMP_WORK:/work" eclipse-temurin:21-jre-jammy sh -c "java -cp /work SigDemo" >/dev/null
sleep 2
{
  echo "# Collected UTC: $STAMP"
  echo "=== B1: sh -c java ==="
  docker top b1-shell
} > "$OUT_DIR/b1-sigterm.txt"
docker stop -t 5 b1-shell >/dev/null
{
  echo "exit_code=$(docker inspect -f '{{.State.ExitCode}}' b1-shell)"
  docker logs b1-shell 2>&1
} >> "$OUT_DIR/b1-sigterm.txt"
docker rm b1-shell >/dev/null

docker run -d --name b1-exec -v "$TMP_WORK:/work" eclipse-temurin:21-jre-jammy sh -c "exec java -cp /work SigDemo" >/dev/null
sleep 2
{
  echo ""
  echo "=== B1: exec java ==="
  docker top b1-exec
} >> "$OUT_DIR/b1-sigterm.txt"
docker stop -t 5 b1-exec >/dev/null
{
  echo "exit_code=$(docker inspect -f '{{.State.ExitCode}}' b1-exec)"
  docker logs b1-exec 2>&1
} >> "$OUT_DIR/b1-sigterm.txt"
docker rm b1-exec >/dev/null

# B2
{
  echo "# Collected UTC: $STAMP"
  echo "=== B2: Fixed -Xmx1800m ==="
  docker run --rm --memory=2g eclipse-temurin:21-jre-jammy \
    java -Xms1800m -Xmx1800m -XX:+PrintFlagsFinal -version 2>&1 \
    | grep -E 'MaxHeapSize|InitialHeapSize'
  echo ""
  echo "=== B2: -XX:MaxRAMPercentage=65.0 ==="
  docker run --rm --memory=2g eclipse-temurin:21-jre-jammy \
    java -XX:MaxRAMPercentage=65.0 -XX:InitialRAMPercentage=65.0 -XX:+PrintFlagsFinal -version 2>&1 \
    | grep -E 'MaxHeapSize|InitialHeapSize'
} > "$OUT_DIR/b2-heap.txt"

# B5
docker pull eclipse-temurin:21-jre-alpine >/dev/null
docker pull eclipse-temurin:21-jre-jammy >/dev/null
{
  echo "# Collected UTC: $STAMP"
  docker images --format '{{.Repository}}:{{.Tag}} {{.Size}}' \
    | grep 'eclipse-temurin:21-jre'
} > "$OUT_DIR/b5-image-sizes.txt"

# B6
mkdir -p "$TMP_WORK/b6-shell" "$TMP_WORK/b6-exec"
cp "$TMP_WORK/SigDemo.class" "$TMP_WORK/b6-shell/SigDemo.class"
cp "$TMP_WORK/SigDemo.class" "$TMP_WORK/b6-exec/SigDemo.class"
cat <<'EOF' > "$TMP_WORK/b6-shell/Dockerfile"
FROM eclipse-temurin:21-jre-jammy
COPY SigDemo.class /app/
ENTRYPOINT java -cp /app SigDemo
EOF
cat <<'EOF' > "$TMP_WORK/b6-exec/Dockerfile"
FROM eclipse-temurin:21-jre-jammy
COPY SigDemo.class /app/
ENTRYPOINT ["java", "-cp", "/app", "SigDemo"]
EOF
docker build -q -t dj-b6-shell "$TMP_WORK/b6-shell" >/dev/null
docker build -q -t dj-b6-exec "$TMP_WORK/b6-exec" >/dev/null
docker run -d --name b6-shell dj-b6-shell >/dev/null
sleep 2
docker stop -t 5 b6-shell >/dev/null
{
  echo "# Collected UTC: $STAMP"
  echo "=== B6: Dockerfile shell ENTRYPOINT ==="
  echo "exit_code=$(docker inspect -f '{{.State.ExitCode}}' b6-shell)"
  docker logs b6-shell 2>&1
} > "$OUT_DIR/b6-dockerfile-entrypoint.txt"
docker rm b6-shell >/dev/null

docker run -d --name b6-exec dj-b6-exec >/dev/null
sleep 2
docker stop -t 5 b6-exec >/dev/null
{
  echo ""
  echo "=== B6: Dockerfile exec array ENTRYPOINT ==="
  echo "exit_code=$(docker inspect -f '{{.State.ExitCode}}' b6-exec)"
  docker logs b6-exec 2>&1
} >> "$OUT_DIR/b6-dockerfile-entrypoint.txt"
docker rm b6-exec >/dev/null

# B7
{
  echo "# Collected UTC: $STAMP"
  echo "=== B7: OpenJDK 21 -XX:+UseConcMarkSweepGC ==="
  set +e
  docker run --rm eclipse-temurin:21-jre-jammy java -XX:+UseConcMarkSweepGC -version 2>&1
  echo "exit_code=$?"
  echo ""
  echo "=== B7: OpenJDK 21 -XX:PermSize=128m ==="
  docker run --rm eclipse-temurin:21-jre-jammy java -XX:PermSize=128m -version 2>&1
  echo "exit_code=$?"
  set -e
} > "$OUT_DIR/b7-removed-jvm-flags.txt"

# B9
{
  echo "# Collected UTC: $STAMP"
  echo "=== B9: OpenJDK 21 -Xlog:gc* sample ==="
  docker run --rm eclipse-temurin:21-jre-jammy \
    java -Xms32m -Xmx32m -XX:+UseG1GC -Xlog:gc*:stdout:time,level,tags -version 2>&1
} > "$OUT_DIR/b9-gc-log-format.txt"

if [ "$RUN_MYSQL" = "true" ]; then
  docker run -d --name b8-mysql -e MYSQL_ROOT_PASSWORD=verifypass -e MYSQL_DATABASE=dj_verify mysql:8.0 >/dev/null
  READY=false
  for i in $(seq 1 45); do
    if docker exec b8-mysql mysql -uroot -pverifypass dj_verify -e "SELECT 1;" >/dev/null 2>&1; then
      READY=true
      break
    fi
    sleep 2
  done
  if [ "$READY" != "true" ]; then
    echo "[verify-local] MySQL 8.0 启动超时" >&2
    docker logs b8-mysql >&2 || true
    exit 1
  fi
  {
    echo "# Collected UTC: $STAMP"
    echo "=== B8: MySQL 8.0 version & DDL ALGORITHM check ==="
    docker exec -i b8-mysql mysql -uroot -pverifypass dj_verify <<'SQL' 2>&1
      SELECT VERSION();
      CREATE TABLE orders (id BIGINT PRIMARY KEY, status VARCHAR(16)) ENGINE=InnoDB;
      INSERT INTO orders VALUES (1, 'NEW'), (2, 'PAID');
      ALTER TABLE orders ADD COLUMN note VARCHAR(64) NULL, ALGORITHM=INSTANT;
      SHOW CREATE TABLE orders\G
SQL
    docker exec -i b8-mysql mysql -uroot -pverifypass dj_verify <<'SQL' 2>&1
      ALTER TABLE orders MODIFY COLUMN status VARCHAR(32), ALGORITHM=COPY;
SQL
  } > "$OUT_DIR/b8-mysql-ddl-algo.txt"
  docker rm -f b8-mysql >/dev/null
fi

echo "[verify-local] 完成。输出目录：$OUT_DIR"
ls -la "$OUT_DIR"

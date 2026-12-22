import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * Budget Request Form – web prototype server (CAMT Navigator).
 *
 * No external libraries: run with  java src/BudgetServer.java  (JDK 17+),
 * then open http://localhost:8080
 *
 * - Serves the web pages in ./web
 * - JSON API under /api (the signed-in user is sent in the X-User header,
 *   standing in for CMU account sign-in)
 * - Keeps all data in ./data/db.json (delete the file or call POST /api/reset to start over)
 */
public class BudgetServer {

    /** Current Thai fiscal year (Buddhist era), from today's date: October starts the next year. Never earlier than 2570, the year the sample data is built around. */
    static final int FISCAL_YEAR = Math.max(2570, java.time.LocalDate.now().getYear() + 543 + (java.time.LocalDate.now().getMonthValue() >= 10 ? 1 : 0));
    /** First fiscal year the system keeps records for: every year from here to the current one is offered in year filters. */
    static final int FIRST_FISCAL_YEAR = 2568;
    static Path root, webDir, dbFile;
    static Map<String, Object> db;
    static final Object LOCK = new Object();

    public static void main(String[] args) throws Exception {
        int port = args.length > 0 ? Integer.parseInt(args[0]) : 8080;
        root = Paths.get(System.getProperty("app.root", ".")).toAbsolutePath().normalize();
        webDir = root.resolve("web");
        dbFile = root.resolve("data").resolve("db.json");
        if (!Files.isDirectory(webDir)) {
            System.err.println("Folder 'web' not found at " + webDir + " - run this command from the project folder.");
            System.exit(1);
        }
        loadOrSeed();
        HttpServer server = HttpServer.create(new InetSocketAddress(port), 0);
        server.createContext("/api/", BudgetServer::handleApi);
        server.createContext("/", BudgetServer::handleStatic);
        server.start();
        System.out.println("Budget Request prototype is running: http://localhost:" + port + "   (Ctrl+C to stop)");
    }

    // ------------------------------------------------------------------ static files

    static void handleStatic(HttpExchange ex) throws IOException {
        String p = ex.getRequestURI().getPath();
        if (p.equals("/")) p = "/index.html";
        Path f = webDir.resolve(p.substring(1)).normalize();
        if (!f.startsWith(webDir) || !Files.isRegularFile(f)) {
            send(ex, 404, "text/plain; charset=utf-8", "ไม่พบหน้าที่ระบุ".getBytes(StandardCharsets.UTF_8));
            return;
        }
        String name = f.getFileName().toString();
        String type = name.endsWith(".html") ? "text/html; charset=utf-8"
                : name.endsWith(".css") ? "text/css; charset=utf-8"
                : name.endsWith(".js") ? "application/javascript; charset=utf-8"
                : name.endsWith(".svg") ? "image/svg+xml"
                : name.endsWith(".png") ? "image/png" : "application/octet-stream";
        ex.getResponseHeaders().set("Cache-Control", "no-store");
        send(ex, 200, type, Files.readAllBytes(f));
    }

    // ------------------------------------------------------------------ API

    static class ApiError extends RuntimeException {
        final int status; final List<String> errors;
        ApiError(int status, String msg) { this(status, List.of(msg)); }
        ApiError(int status, List<String> errors) { super(String.join(", ", errors)); this.status = status; this.errors = errors; }
    }

    static void handleApi(HttpExchange ex) throws IOException {
        try {
            String method = ex.getRequestMethod();
            String[] seg = Arrays.stream(ex.getRequestURI().getPath().split("/")).filter(s -> !s.isEmpty()).toArray(String[]::new);
            // seg[0] == "api"
            Object result;
            synchronized (LOCK) {
                result = route(ex, method, seg);
            }
            sendJson(ex, 200, result);
        } catch (ApiError e) {
            sendJson(ex, e.status, Map.of("errors", e.errors));
        } catch (Exception e) {
            e.printStackTrace();
            sendJson(ex, 500, Map.of("errors", List.of("ระบบขัดข้อง: " + e.getMessage())));
        }
    }

    static Object route(HttpExchange ex, String method, String[] seg) throws IOException {
        String a = seg.length > 1 ? seg[1] : "";
        if (a.equals("meta") && method.equals("GET")) return meta();
        if (a.equals("reset") && method.equals("POST")) { seed(); save(); return Map.of("ok", true); }
        if (a.equals("overview") && method.equals("GET")) return overview(currentUser(ex));
        if (!a.equals("requests")) throw new ApiError(404, "ไม่พบบริการที่ระบุ");

        Map<String, Object> user = currentUser(ex);
        if (seg.length == 2) {
            if (method.equals("GET")) return listRequests(user);
            if (method.equals("POST")) return createRequest(user, body(ex));
        }
        if (seg.length >= 3) {
            Map<String, Object> r = findRequest(seg[2]);
            if (seg.length == 3) {
                if (method.equals("GET")) { checkCanView(user, r); return r; }
                if (method.equals("PUT")) return updateRequest(user, r, body(ex));
                if (method.equals("DELETE")) return deleteDraft(user, r);
            }
            if (seg.length == 4 && method.equals("POST")) {
                Map<String, Object> b = body(ex);
                switch (seg[3]) {
                    case "submit": return submit(user, r, b);
                    case "approve": return approve(user, r, b);
                    case "return": return returnForEdit(user, r, b);
                    case "copy": return copy(user, r);
                    case "disburse": return disburse(user, r, b);
                    case "close": return closeRequest(user, r, b);
                    default: break;
                }
            }
        }
        throw new ApiError(404, "ไม่พบบริการที่ระบุ");
    }

    // ------------------------------------------------------------------ meta

    static Map<String, Object> meta() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("fiscalYear", FISCAL_YEAR);
        m.put("users", db.get("users"));
        m.put("units", db.get("units"));
        m.put("projectCategories", projectCategories());
        m.put("cycle", cycle());
        m.put("firstFiscalYear", FIRST_FISCAL_YEAR);
        m.put("budgetTemplates", Map.of("curriculum", budgetTemplate("curriculum"), "department", budgetTemplate("department")));
        return m;
    }

    static List<Object> projectCategories() {
        return List.of(
            cat("ค่าตอบแทน", List.of("ค่าตอบแทนวิทยากร", "ค่าตอบแทนกรรมการ", "ค่าตอบแทนอาจารย์พิเศษ"), List.of("วิทยากร", "ตอบแทน", "กรรมการ", "อาจารย์พิเศษ"), false, false),
            cat("ค่าใช้สอย", List.of("ค่าอาหาร", "ค่าอาหารว่าง", "ค่าเดินทาง", "ค่าที่พัก", "ค่าเช่า"), List.of("อาหาร", "ว่าง", "เครื่องดื่ม", "เดินทาง", "รถ", "ที่พัก", "เช่า"), false, false),
            cat("ค่าวัสดุ", List.of("วัสดุสำนักงาน", "ค่าพิมพ์เอกสาร", "วัสดุคอมพิวเตอร์"), List.of("วัสดุ", "กระดาษ", "พิมพ์", "เอกสาร", "หมึก"), false, false),
            cat("ค่าครุภัณฑ์", List.of("ครุภัณฑ์คอมพิวเตอร์", "ครุภัณฑ์โสตทัศนูปกรณ์", "ครุภัณฑ์สำนักงาน"), List.of("โน้ตบุ๊ก", "คอมพิวเตอร์", "โปรเจกเตอร์", "กล้อง", "จอ", "เครื่อง"), true, true)
        );
    }

    static Map<String, Object> cat(String name, List<String> subs, List<String> keywords, boolean askEquipment, boolean procurement) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", name); m.put("subs", subs); m.put("keywords", keywords);
        m.put("askEquipment", askEquipment); m.put("procurement", procurement);
        return m;
    }

    /** Category structure of the client's Excel template "แบบฟอร์มคำขอตั้งงบประมาณรายจ่ายจากเงินรายได้ 2570". */
    static List<Object> budgetTemplate(String unitType) {
        List<Object> cats = new ArrayList<>();
        if (unitType.equals("curriculum")) {
            cats.add(tcat(1, "ด้านงบกระบวนวิชา", new Object[][]{{"ค่าตอบแทนอาจารย์พิเศษ", 0, 0}, {"ค่าตอบแทนวิทยากร", 0, 0}, {"จัดซื้อวัสดุในรายวิชา", 0, 0}, {"ค่าตอบแทนคณะกรรมการ", 0, 0}, {"ค่านิเทศสหกิจ / เดินทางสหกิจ", 0, 0}}));
            cats.add(tcat(2, "โครงการในหลักสูตร", new Object[][]{{"โครงการดูงานนักศึกษา", 90000, 90000}, {"โครงการประจำ เช่น SE Show Pro / Game Jam", 0, 0}, {"โครงการพัฒนาหลักสูตร (ระบุชื่อโครงการ)", 0, 0}}));
            cats.add(tcat(3, "ค่าใช้สอยในหลักสูตร", new Object[][]{{"ค่าอาหารว่างและเครื่องดื่มในการประชุม", 0, 0}, {"ค่าอาหารว่างและเครื่องดื่มในการประชุม มคอ.7", 0, 0}, {"ค่ากระดาษข้อสอบ", 0, 0}, {"ค่าตรวจข้อสอบและถ่ายเอกสาร", 0, 0}}));
            cats.add(tcat(4, "รายจ่ายสำนักวิชา", new Object[][]{{"ค่าสอนเกินภาระงาน", 0, 0}, {"ค่าจ้างเหมา TA และผู้ช่วยสอน", 0, 0}, {"ค่าตอบแทนกรรมการสอบ / ประเมินผล", 0, 0}, {"ทุนนักศึกษาช่วยสอน", 0, 0}}));
        } else {
            cats.add(tcat(1, "งบดำเนินงาน", new Object[][]{{"ค่าดำเนินงานหลักของหน่วยงาน", 0, 0}, {"ค่าอาหารว่างและเครื่องดื่มในการประชุมภายใน", 15000, 10000}, {"ค่าวัสดุ", 0, 0}, {"ค่ารับรอง", 0, 0}, {"ค่าตอบแทนล่วงเวลา และค่าตอบแทนอื่นๆ", 0, 0}}));
            cats.add(tcat(2, "โครงการในหน่วยงาน", new Object[][]{{"โครงการตามภารกิจ (ระบุชื่อโครงการ)", 0, 0}, {"โครงการพัฒนาหน่วยงาน / สนับสนุนยุทธศาสตร์", 0, 0}}));
            cats.add(tcat(3, "Facility อุปกรณ์และครุภัณฑ์", new Object[][]{{"ค่า licence หรือ Software / hardware", 0, 0}}));
        }
        return cats;
    }

    static Map<String, Object> tcat(int no, String name, Object[][] rows) {
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("no", no); c.put("name", name);
        List<Object> rs = new ArrayList<>();
        for (Object[] r : rows) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("name", r[0]); row.put("a69", r[1]); row.put("u69", r[2]);
            row.put("req", 0); row.put("q", new ArrayList<>(List.of(0, 0, 0, 0))); row.put("reason", "");
            rs.add(row);
        }
        c.put("rows", rs);
        return c;
    }

    // ------------------------------------------------------------------ users & access

    @SuppressWarnings("unchecked")
    static Map<String, Object> currentUser(HttpExchange ex) {
        String id = ex.getRequestHeaders().getFirst("X-User");
        if (id == null) throw new ApiError(401, "กรุณาเข้าสู่ระบบด้วยบัญชี CMU Account");
        for (Object u : (List<Object>) db.get("users")) {
            Map<String, Object> m = (Map<String, Object>) u;
            if (id.equals(m.get("id"))) return m;
        }
        throw new ApiError(401, "ไม่พบข้อมูลผู้ใช้งาน");
    }

    @SuppressWarnings("unchecked")
    static Map<String, Object> unit(String id) {
        for (Object u : (List<Object>) db.get("units")) {
            Map<String, Object> m = (Map<String, Object>) u;
            if (id.equals(m.get("id"))) return m;
        }
        throw new ApiError(500, "ไม่พบข้อมูลหน่วยงาน " + id);
    }

    static boolean isRequester(Map<String, Object> u) { return "requester".equals(u.get("role")); }
    static boolean isApprover(Map<String, Object> u) { return "approver".equals(u.get("role")); }
    /** A requester works in one unit; an approver may head several units (every unit whose approverId is theirs). */
    static boolean sameUnit(Map<String, Object> u, Map<String, Object> r) {
        if (Objects.equals(u.get("unitId"), r.get("unitId"))) return true;
        return isApprover(u) && scopeUnitIds(u).contains(str(r.get("unitId")));
    }
    static List<String> scopeUnitIds(Map<String, Object> u) {
        List<String> ids = new ArrayList<>();
        for (Object o : asList(db.get("units"))) {
            Map<String, Object> un = asMap(o);
            if (Objects.equals(un.get("id"), u.get("unitId")) || (isApprover(u) && Objects.equals(un.get("approverId"), u.get("id")))) ids.add(str(un.get("id")));
        }
        return ids;
    }

    static void checkCanView(Map<String, Object> u, Map<String, Object> r) {
        if (!sameUnit(u, r)) throw new ApiError(403, "ไม่มีสิทธิ์เข้าถึงคำขอของหน่วยงานอื่น");
        if (isApprover(u) && "draft".equals(r.get("status")) && r.get("submittedAt") == null)
            throw new ApiError(403, "คำขอนี้อยู่ระหว่างจัดทำฉบับร่าง ยังไม่ได้ยื่นขออนุมัติ");
    }

    // ------------------------------------------------------------------ requests

    @SuppressWarnings("unchecked")
    static List<Object> requests() { return (List<Object>) db.get("requests"); }

    @SuppressWarnings("unchecked")
    static Map<String, Object> findRequest(String id) {
        for (Object o : requests()) {
            Map<String, Object> r = (Map<String, Object>) o;
            if (id.equals(r.get("id"))) return r;
        }
        throw new ApiError(404, "ไม่พบข้อมูลคำขอ");
    }

    @SuppressWarnings("unchecked")
    static List<Object> listRequests(Map<String, Object> u) {
        List<Object> out = new ArrayList<>();
        for (Object o : requests()) {
            Map<String, Object> r = (Map<String, Object>) o;
            if (!sameUnit(u, r)) continue;
            if (isApprover(u) && "draft".equals(r.get("status")) && r.get("submittedAt") == null) continue;
            Map<String, Object> s = new LinkedHashMap<>(r);
            s.remove("data");
            s.put("archived", num(r.get("fiscalYear")).intValue() < FISCAL_YEAR && !"approved".equals(r.get("status")));
            if ("project".equals(r.get("formType"))) {
                Map<String, Object> p = asMap(asMap(r.get("data")).get("project"));
                s.put("approveBy", p.get("approveBy")); s.put("start", p.get("start")); s.put("end", p.get("end"));
            }
            s.put("qPlan", quarterPlan(r));
            s.put("catTotals", categoryTotals(r));
            s.put("attachments", asMap(r.get("data")).get("attachments") instanceof List ? asMap(r.get("data")).get("attachments") : new ArrayList<>());
            s.put("disbursed", disbursedTotal(r));
            s.put("disbCount", asList(r.get("disbursements")).size());
            s.put("disbursedQ", disbursedByQuarter(r));
            out.add(s);
        }
        out.sort((x, y) -> String.valueOf(((Map<String, Object>) y).get("updatedAt")).compareTo(String.valueOf(((Map<String, Object>) x).get("updatedAt"))));
        return out;
    }

    static Map<String, Object> createRequest(Map<String, Object> u, Map<String, Object> b) {
        if (!isRequester(u)) throw new ApiError(403, "เฉพาะผู้ยื่นคำขอเท่านั้นที่สามารถสร้างคำขอได้");
        String formType = String.valueOf(b.get("formType"));
        if (!formType.equals("project") && !formType.equals("budget")) throw new ApiError(400, "ประเภทแบบฟอร์มไม่ถูกต้อง");
        Map<String, Object> un = unit((String) u.get("unitId"));
        Map<String, Object> data = b.get("data") instanceof Map ? asMap(b.get("data")) : emptyData(formType, (String) un.get("type"));
        if (data.get("project") instanceof Map) asMap(data.get("project")).put("owner", u.get("name"));
        Map<String, Object> r = newRequest(u, un, formType, FISCAL_YEAR, data);
        log(r, u, "สร้างฉบับร่าง", null);
        requests().add(r);
        save();
        return r;
    }

    static Map<String, Object> newRequest(Map<String, Object> u, Map<String, Object> un, String formType, int fy, Map<String, Object> data) {
        Map<String, Object> r = new LinkedHashMap<>();
        String now = now();
        r.put("id", UUID.randomUUID().toString().substring(0, 8));
        r.put("number", nextNumber(fy));
        r.put("formType", formType);
        r.put("unitId", un.get("id"));
        r.put("unitType", un.get("type"));
        r.put("fiscalYear", fy);
        r.put("createdBy", u.get("id"));
        r.put("createdByName", u.get("name"));
        r.put("status", "draft");
        r.put("round", 0);
        r.put("createdAt", now);
        r.put("updatedAt", now);
        r.put("submittedAt", null);
        r.put("holder", u.get("name"));
        r.put("lastReturn", null);
        r.put("data", data);
        r.put("title", titleOf(formType, data, fy));
        r.put("total", total(formType, data));
        r.put("log", new ArrayList<>());
        return r;
    }

    static Map<String, Object> emptyData(String formType, String unitType) {
        Map<String, Object> d = new LinkedHashMap<>();
        if (formType.equals("project")) {
            Map<String, Object> p = new LinkedHashMap<>();
            for (String k : List.of("name", "start", "end", "approveBy", "owner", "background", "objective", "target")) p.put(k, "");
            p.put("alignments", new ArrayList<>(List.of("")));
            p.put("participants", 0);
            d.put("project", p);
            d.put("items", new ArrayList<>());
            d.put("attachments", new ArrayList<>());
        } else {
            d.put("cats", budgetTemplate(unitType));
        }
        return d;
    }

    static Map<String, Object> updateRequest(Map<String, Object> u, Map<String, Object> r, Map<String, Object> b) {
        checkEditable(u, r);
        if (!(b.get("data") instanceof Map)) throw new ApiError(400, "ไม่พบข้อมูลสำหรับบันทึก");
        Map<String, Object> data = asMap(b.get("data"));
        r.put("data", data);
        r.put("title", titleOf((String) r.get("formType"), data, num(r.get("fiscalYear")).intValue()));
        r.put("total", total((String) r.get("formType"), data));
        r.put("updatedAt", now());
        save();
        return r;
    }

    static void checkEditable(Map<String, Object> u, Map<String, Object> r) {
        if (!isRequester(u) || !sameUnit(u, r)) throw new ApiError(403, "ไม่มีสิทธิ์แก้ไขคำขอนี้");
        if (num(r.get("fiscalYear")).intValue() < FISCAL_YEAR)
            throw new ApiError(409, "คำขอของปีงบประมาณที่ผ่านมาไม่สามารถแก้ไขได้");
        String st = (String) r.get("status");
        if (!st.equals("draft") && !st.equals("returned"))
            throw new ApiError(409, "คำขอที่ยื่นแล้วไม่สามารถแก้ไขได้");
    }

    static Map<String, Object> submit(Map<String, Object> u, Map<String, Object> r, Map<String, Object> b) {
        checkEditable(u, r);
        if (!Boolean.TRUE.equals(b.get("confirm"))) throw new ApiError(400, "กรุณาให้คำรับรองการตรวจสอบข้อมูลก่อนยื่นคำขอ");
        List<String> errors = validate((String) r.get("formType"), asMap(r.get("data")));
        if (!errors.isEmpty()) throw new ApiError(400, errors);
        Map<String, Object> un = unit((String) r.get("unitId"));
        r.put("status", "pending");
        r.put("round", num(r.get("round")).intValue() + 1);
        r.put("submittedAt", now());
        r.put("updatedAt", now());
        r.put("holder", un.get("approverTitle"));
        log(r, u, num(r.get("round")).intValue() > 1 ? "ยื่นคำขอครั้งที่ " + r.get("round") + " (หลังแก้ไข)" : "ยื่นคำขอ", null);
        save();
        return r;
    }

    static void checkApprover(Map<String, Object> u, Map<String, Object> r) {
        if (!isApprover(u) || !sameUnit(u, r)) throw new ApiError(403, "ไม่มีสิทธิ์พิจารณาคำขอของหน่วยงานนี้");
        if (!"pending".equals(r.get("status"))) throw new ApiError(409, "คำขอนี้ได้รับการพิจารณาแล้ว หรือยังไม่ได้ยื่นขออนุมัติ");
        if (num(r.get("fiscalYear")).intValue() < FISCAL_YEAR) throw new ApiError(409, "คำขอของปีงบประมาณที่ผ่านมาไม่สามารถพิจารณาได้");
        if (Objects.equals(u.get("id"), r.get("createdBy"))) throw new ApiError(403, "ผู้อนุมัติไม่สามารถพิจารณาคำขอที่ตนเองเป็นผู้ยื่นได้");
    }

    static Map<String, Object> approve(Map<String, Object> u, Map<String, Object> r, Map<String, Object> b) {
        checkApprover(u, r);
        r.put("status", "approved");
        r.put("holder", "งานแผน");
        r.put("updatedAt", now());
        String note = str(b.get("note")).trim();
        log(r, u, "อนุมัติ ส่งงานแผน", note.isEmpty() ? null : note);
        save();
        return r;
    }

    static Map<String, Object> returnForEdit(Map<String, Object> u, Map<String, Object> r, Map<String, Object> b) {
        checkApprover(u, r);
        String reason = str(b.get("reason")).trim();
        boolean hasMarks = b.get("suggestion") instanceof Map
            && (!asList(asMap(b.get("suggestion")).get("changes")).isEmpty() || !asMap(asMap(b.get("suggestion")).get("notes")).isEmpty());
        if (reason.isEmpty() && !hasMarks) throw new ApiError(400, "กรุณาระบุข้อเสนอแก้ไขหรือหมายเหตุอย่างน้อย 1 รายการ");
        r.put("status", "returned");
        r.put("holder", r.get("createdByName"));
        r.put("updatedAt", now());
        Map<String, Object> lr = new LinkedHashMap<>();
        lr.put("reason", reason); lr.put("by", u.get("name")); lr.put("at", now());
        // optional "trial copy": the approver's edited version, the list of changed fields and small notes
        if (b.get("suggestion") instanceof Map) {
            Map<String, Object> sg = asMap(parse(toJson(b.get("suggestion"))));
            if (!(sg.get("data") instanceof Map)) throw new ApiError(400, "ข้อเสนอแก้ไขไม่ถูกต้อง");
            if (!(sg.get("changes") instanceof List)) sg.put("changes", new ArrayList<>());
            if (!(sg.get("notes") instanceof Map)) sg.put("notes", new LinkedHashMap<>());
            sg.put("round", r.get("round"));
            lr.put("suggestion", sg);
        }
        r.put("lastReturn", lr);
        int nc = lr.get("suggestion") == null ? 0 : asList(asMap(lr.get("suggestion")).get("changes")).size();
        int nn = lr.get("suggestion") == null ? 0 : asMap(asMap(lr.get("suggestion")).get("notes")).size();
        log(r, u, "ตีกลับ" + (nc + nn > 0 ? " (เสนอแก้ไข " + nc + " รายการ · หมายเหตุ " + nn + " รายการ)" : ""), reason.isEmpty() ? null : reason);
        save();
        return r;
    }

    /** Only an unsent draft can be deleted, by a requester of the same unit. */
    // ------------------------------------------------------------------ yearly cycle: request → quarterly tracking → closing

    /** Phases of the fiscal-year cycle and the budget envelopes set by the planning unit (prototype values). */
    static Map<String, Object> cycle() {
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("fiscalYear", FISCAL_YEAR);
        c.put("phases", List.of(
            phase("request", "ช่วงจัดทำคำขอ", (FISCAL_YEAR - 1) + "-10-01", FISCAL_YEAR + "-01-31"),
            phase("tracking", "ช่วงติดตามการใช้งบรายไตรมาส", FISCAL_YEAR + "-02-01", FISCAL_YEAR + "-08-31"),
            phase("closing", "ช่วงปิดโครงการ", FISCAL_YEAR + "-09-01", FISCAL_YEAR + "-09-30")));
        return c;
    }
    static Map<String, Object> phase(String key, String name, String start, String end) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("key", key); m.put("name", name); m.put("start", start); m.put("end", end);
        return m;
    }
    /** Annual budget envelope per unit. Units without users in this prototype carry fixed sample figures. */
    static final Map<String, Double> TARGETS = Map.of("se", 600000.0, "edu", 350000.0, "stu", 280000.0, "intl", 220000.0);

    static Map<String, Object> overview(Map<String, Object> u) {
        List<Object> units = new ArrayList<>();
        double[] fac = new double[6]; // target, requested, approved, disbursed, draft, pending
        List<String> scope = scopeUnitIds(u);
        for (Object o : asList(db.get("units"))) {
            Map<String, Object> un = asMap(o);
            if (!scope.contains(str(un.get("id")))) continue;
            double target = TARGETS.getOrDefault(str(un.get("id")), 0.0), req = 0, appr = 0, disb = 0, draft = 0, pend = 0;
            for (Object x : requests()) {
                Map<String, Object> r = asMap(x);
                if (!Objects.equals(r.get("unitId"), un.get("id")) || num(r.get("fiscalYear")).intValue() != FISCAL_YEAR) continue;
                double t = num(r.get("total")).doubleValue();
                String st = str(r.get("status"));
                if (st.equals("draft")) { draft += t; continue; }
                req += t;
                if (st.equals("approved") || st.equals("closed")) appr += t; else pend += t;
                disb += disbursedTotal(r);
            }
            units.add(unitRow(un.get("id"), un.get("name"), un.get("type"), target, req, appr, disb, draft, pend, Objects.equals(un.get("id"), u.get("unitId"))));
            fac[0] += target; fac[1] += req; fac[2] += appr; fac[3] += disb; fac[4] += draft; fac[5] += pend;
        }
        Map<String, Object> f = new LinkedHashMap<>();
        f.put("units", units.size()); f.put("target", fac[0]); f.put("requested", fac[1]); f.put("approved", fac[2]); f.put("disbursed", fac[3]); f.put("draft", fac[4]); f.put("pending", fac[5]);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("fiscalYear", FISCAL_YEAR); out.put("total", f); out.put("units", units);
        return out;
    }
    static Map<String, Object> unitRow(Object id, Object name, Object type, double target, double req, double appr, double disb, double draft, double pend, boolean mine) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", id); m.put("name", name); m.put("type", type); m.put("target", target); m.put("requested", req); m.put("approved", appr);
        m.put("disbursed", disb); m.put("draft", draft); m.put("pending", pend); m.put("mine", mine);
        return m;
    }

    /** Requested amount per expense category (project: item category; budget form: expense group). */
    static Map<String, Object> categoryTotals(Map<String, Object> r) {
        Map<String, Object> m = new LinkedHashMap<>();
        Map<String, Object> d = asMap(r.get("data"));
        if ("project".equals(r.get("formType"))) {
            for (Object it : asList(d.get("items"))) {
                String c = str(asMap(it).get("category")); if (c.isEmpty()) c = "ไม่ระบุหมวด";
                m.put(c, num(m.get(c)).doubleValue() + itemTotal(asMap(it)));
            }
        } else {
            for (Object c : asList(d.get("cats"))) {
                double t = 0;
                for (Object row : asList(asMap(c).get("rows"))) t += num(asMap(row).get("req")).doubleValue();
                if (t > 0) m.put(str(asMap(c).get("name")), num(m.get(str(asMap(c).get("name")))).doubleValue() + t);
            }
        }
        return m;
    }

    /** Planned spending per fiscal quarter (Q1 = ต.ค.–ธ.ค.). */
    static List<Object> quarterPlan(Map<String, Object> r) {
        double[] q = new double[4];
        Map<String, Object> d = asMap(r.get("data"));
        if ("project".equals(r.get("formType"))) {
            for (Object it : asList(d.get("items"))) {
                List<Object> m = asList(asMap(it).get("monthly"));
                for (int i = 0; i < m.size() && i < 12; i++) q[i / 3] += num(m.get(i)).doubleValue();
            }
        } else {
            for (Object c : asList(d.get("cats")))
                for (Object row : asList(asMap(c).get("rows"))) {
                    List<Object> qq = asList(asMap(row).get("q"));
                    for (int i = 0; i < qq.size() && i < 4; i++) q[i] += num(qq.get(i)).doubleValue();
                }
        }
        return new ArrayList<>(List.of(q[0], q[1], q[2], q[3]));
    }
    static double disbursedTotal(Map<String, Object> r) {
        double t = 0;
        for (Object o : asList(r.get("disbursements"))) t += num(asMap(o).get("amount")).doubleValue();
        return t;
    }
    static List<Object> disbursedByQuarter(Map<String, Object> r) {
        double[] q = new double[4];
        for (Object o : asList(r.get("disbursements"))) { Map<String, Object> d = asMap(o); q[Math.max(0, Math.min(3, num(d.get("quarter")).intValue()))] += num(d.get("amount")).doubleValue(); }
        return new ArrayList<>(List.of(q[0], q[1], q[2], q[3]));
    }
    /** Fiscal quarter of a Buddhist-era date "2570-03-05": ต.ค.–ธ.ค. = 0 … ก.ค.–ก.ย. = 3. */
    static int quarterOf(String be) {
        int m = Integer.parseInt(be.substring(5, 7));
        return m >= 10 ? 0 : m <= 3 ? 1 : m <= 6 ? 2 : 3;
    }

    static Map<String, Object> disburse(Map<String, Object> u, Map<String, Object> r, Map<String, Object> b) {
        if (!isRequester(u) || !sameUnit(u, r)) throw new ApiError(403, "ไม่มีสิทธิ์บันทึกการเบิกจ่ายของคำขอนี้");
        if (!"approved".equals(r.get("status"))) throw new ApiError(409, "บันทึกการเบิกจ่ายได้เฉพาะคำขอที่ได้รับอนุมัติและยังไม่ปิดโครงการ");
        double amount = num(b.get("amount")).doubleValue();
        String date = str(b.get("date"));
        if (amount <= 0) throw new ApiError(400, "กรุณาระบุจำนวนเงินที่เบิกจ่าย");
        if (!date.matches("\\d{4}-\\d{2}-\\d{2}")) throw new ApiError(400, "กรุณาระบุวันที่เบิกจ่าย");
        double total = num(r.get("total")).doubleValue(), done = disbursedTotal(r);
        if (done + amount > total + 0.001) throw new ApiError(400, "จำนวนเงินเกินวงเงินคงเหลือ (" + fmt(total - done) + ")");
        // which budget line the money is drawn from, and the evidence behind it
        String itemKey = str(b.get("itemKey"));
        Map<String, Object> line = budgetLine(r, itemKey);
        if (line == null) throw new ApiError(400, "กรุณาเลือกรายการงบประมาณที่เบิกจ่าย");
        double lineLeft = num(line.get("total")).doubleValue() - disbursedFor(r, itemKey);
        if (amount > lineLeft + 0.001) throw new ApiError(400, "จำนวนเงินเกินวงเงินคงเหลือของรายการ \"" + line.get("name") + "\" (" + fmt(lineLeft) + ")");
        List<Object> evidence = new ArrayList<>();
        for (Object o : asList(b.get("evidence"))) { Map<String, Object> e = asMap(o); if (!str(e.get("name")).isBlank()) { Map<String, Object> x = new LinkedHashMap<>(); x.put("name", str(e.get("name"))); x.put("type", str(e.get("type"))); evidence.add(x); } }
        if (evidence.isEmpty()) throw new ApiError(400, "กรุณาแนบหลักฐานการเบิกจ่ายอย่างน้อย 1 ไฟล์");
        if (str(b.get("docNo")).isBlank()) throw new ApiError(400, "กรุณาระบุเลขที่เอกสาร");
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("id", UUID.randomUUID().toString().substring(0, 8)); d.put("amount", amount); d.put("date", date); d.put("quarter", quarterOf(date));
        d.put("itemKey", itemKey); d.put("itemName", line.get("name"));
        d.put("payee", str(b.get("payee")).trim()); d.put("docNo", str(b.get("docNo")).trim()); d.put("evidence", evidence);
        d.put("note", str(b.get("note")).trim()); d.put("by", u.get("name")); d.put("at", now());
        if (!(r.get("disbursements") instanceof List)) r.put("disbursements", new ArrayList<>());
        asList(r.get("disbursements")).add(d);
        r.put("updatedAt", now());
        log(r, u, "บันทึกการเบิกจ่าย " + fmt(amount), d.get("note").toString().isEmpty() ? null : str(d.get("note")));
        save();
        return r;
    }

    /** A budget line of a request: project item "i0", "i1"…; budget-form row "c0r2". */
    static Map<String, Object> budgetLine(Map<String, Object> r, String key) {
        Map<String, Object> d = asMap(r.get("data"));
        try {
            Map<String, Object> m = new LinkedHashMap<>();
            if (key.matches("i\\d+")) {
                Map<String, Object> it = asMap(asList(d.get("items")).get(Integer.parseInt(key.substring(1))));
                m.put("name", it.get("name")); m.put("total", itemTotal(it)); return m;
            }
            if (key.matches("c\\d+r\\d+")) {
                int ci = Integer.parseInt(key.substring(1, key.indexOf('r'))), ri = Integer.parseInt(key.substring(key.indexOf('r') + 1));
                Map<String, Object> c = asMap(asList(d.get("cats")).get(ci)), row = asMap(asList(c.get("rows")).get(ri));
                m.put("name", row.get("name")); m.put("total", num(row.get("req")).doubleValue()); return m;
            }
        } catch (IndexOutOfBoundsException e) { return null; }
        return null;
    }
    /** Older disbursement records had no budget line or evidence: attach them to the matching line (by name, else the first with room). */
    static boolean migrateDisbursements() {
        boolean changed = false;
        for (Object o : requests()) {
            Map<String, Object> r = asMap(o);
            for (Object x : asList(r.get("disbursements"))) {
                Map<String, Object> d = asMap(x);
                if (d.get("itemKey") != null) continue;
                List<String> keys = new ArrayList<>();
                Map<String, Object> data = asMap(r.get("data"));
                if ("project".equals(r.get("formType"))) for (int i = 0; i < asList(data.get("items")).size(); i++) keys.add("i" + i);
                else for (int ci = 0; ci < asList(data.get("cats")).size(); ci++) for (int ri = 0; ri < asList(asMap(asList(data.get("cats")).get(ci)).get("rows")).size(); ri++) keys.add("c" + ci + "r" + ri);
                String note = str(d.get("note")), pick = null;
                for (String k : keys) { String nm = str(budgetLine(r, k).get("name")); if (!note.isEmpty() && (nm.contains(note) || note.contains(nm))) { pick = k; break; } }
                if (pick == null) for (String k : keys) if (num(budgetLine(r, k).get("total")).doubleValue() - disbursedFor(r, k) >= num(d.get("amount")).doubleValue() - 0.001) { pick = k; break; }
                if (pick == null && !keys.isEmpty()) pick = keys.get(0);
                if (pick == null) continue;
                d.put("itemKey", pick); d.put("itemName", budgetLine(r, pick).get("name"));
                String date = str(d.get("date"));
                if (d.get("docNo") == null) d.put("docNo", "RC-" + date.replace("-", ""));
                if (d.get("evidence") == null) { Map<String, Object> e = new LinkedHashMap<>(); e.put("name", "ใบเสร็จรับเงิน_" + date + ".pdf"); e.put("type", "ใบเสร็จรับเงิน"); d.put("evidence", new ArrayList<>(List.of(e))); }
                changed = true;
            }
        }
        return changed;
    }

    /** Sample requests of fiscal years before 2570 are finished work: mark them spent in full and closed, so they stay in history. Runs once. */
    static boolean closeOldSamples() {
        if (Boolean.TRUE.equals(db.get("oldSamplesClosed"))) return false;
        db.put("oldSamplesClosed", true);
        for (Object o : requests()) {
            Map<String, Object> r = asMap(o);
            int fy = num(r.get("fiscalYear")).intValue();
            if (fy >= 2570 || !"approved".equals(r.get("status"))) continue;
            double total = num(r.get("total")).doubleValue(), spent = disbursedTotal(r);
            if (total - spent > 0.001) {
                Map<String, Object> d = new LinkedHashMap<>();
                String date = fy + "-08-31";
                d.put("id", UUID.randomUUID().toString().substring(0, 8)); d.put("amount", total - spent); d.put("date", date); d.put("quarter", 3);
                d.put("note", "เบิกจ่ายตามโครงการ"); d.put("by", r.get("createdByName")); d.put("at", r.get("updatedAt"));
                d.put("docNo", "RC-" + fy + "0831"); d.put("evidence", new ArrayList<>(List.of(Map.of("name", "ใบเสร็จรับเงิน_" + date + ".pdf", "type", "ใบเสร็จรับเงิน"))));
                if (!(r.get("disbursements") instanceof List)) r.put("disbursements", new ArrayList<>());
                asList(r.get("disbursements")).add(d);
            }
            Map<String, Object> c = new LinkedHashMap<>();
            c.put("at", r.get("updatedAt")); c.put("by", r.get("createdByName")); c.put("note", "ดำเนินโครงการเสร็จสิ้นตามแผน"); c.put("spent", total); c.put("remaining", 0);
            r.put("closure", c); r.put("status", "closed"); r.put("holder", "-");
        }
        return true;
    }

    static double disbursedFor(Map<String, Object> r, String key) {
        double t = 0;
        for (Object o : asList(r.get("disbursements"))) { Map<String, Object> x = asMap(o); if (key.equals(x.get("itemKey"))) t += num(x.get("amount")).doubleValue(); }
        return t;
    }

    static Map<String, Object> closeRequest(Map<String, Object> u, Map<String, Object> r, Map<String, Object> b) {
        if (!isRequester(u) || !sameUnit(u, r)) throw new ApiError(403, "ไม่มีสิทธิ์ปิดโครงการนี้");
        if (!"approved".equals(r.get("status"))) throw new ApiError(409, "ปิดโครงการได้เฉพาะคำขอที่ได้รับอนุมัติแล้ว");
        String note = str(b.get("note")).trim();
        if (note.isEmpty()) throw new ApiError(400, "กรุณาระบุสรุปผลการดำเนินงาน");
        double total = num(r.get("total")).doubleValue(), spent = disbursedTotal(r);
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("at", now()); c.put("by", u.get("name")); c.put("note", note); c.put("spent", spent); c.put("remaining", total - spent);
        r.put("closure", c);
        r.put("status", "closed");
        r.put("holder", "-");
        r.put("updatedAt", now());
        log(r, u, "ปิดโครงการ · เบิกจ่ายรวม " + fmt(spent) + (total - spent > 0.001 ? " · เงินเหลือจ่าย " + fmt(total - spent) : ""), note);
        save();
        return r;
    }

    /** Approved requests of this fiscal year with disbursements, for the tracking and closing views. Added once. */
    static boolean addTrackingMocks() {
        if (Boolean.TRUE.equals(db.get("trackingMocks"))) return false;
        db.put("trackingMocks", true);
        Map<String, Object> se = unit("se"), edu = unit("edu"), kan = null, phum = null;
        for (Object o : asList(db.get("users"))) { Map<String, Object> x = asMap(o); if ("kanthida.t".equals(x.get("id"))) kan = x; if ("phum.t".equals(x.get("id"))) phum = x; }
        if (kan == null || se == null) return true;
        String[][] okSe = {{"kanthida.t", "ยื่นคำขอ", null}, {"thanakorn.t", "อนุมัติ ส่งงานแผน", "อนุมัติตามที่เสนอ"}};

        Map<String, Object> dA = projectData("ค่ายพัฒนาทักษะโปรแกรมมิ่งสำหรับนักเรียนมัธยมปลาย", "2569-11-14", "2569-11-16", "2569-10-25", List.of("ยุทธศาสตร์ที่ 1 พัฒนาบัณฑิต"), kan.get("name"),
            "ประชาสัมพันธ์หลักสูตรและพัฒนาทักษะการเขียนโปรแกรมให้นักเรียน", "จัดต่อเนื่องทุกปีเพื่อรับนักศึกษาใหม่", 60, "นักเรียนมัธยมศึกษาตอนปลาย",
            List.of(item("ค่าที่พัก", "ค่าใช้สอย", "ค่าที่พัก", "", false, List.of(sub("ห้องพัก", 40, "ห้อง-คืน", 800, "20 ห้อง × 2 คืน")), month(1, 32000)),
                    item("ค่าอาหารผู้เข้าร่วม", "ค่าใช้สอย", "ค่าอาหาร", "", false, List.of(sub("อาหารกลางวัน", 150, "ที่", 120, "50 คน × 3 วัน")), month(1, 18000)),
                    item("ค่าวัสดุอบรม", "ค่าวัสดุ", "วัสดุสำนักงาน", "", false, List.of(sub("ชุดอุปกรณ์อบรม", 50, "ชุด", 200, "")), month(1, 10000))));
        Map<String, Object> rA = backdate(addSeed(kan, se, "project", FISCAL_YEAR, dA, "approved", okSe), "2026-10-06T10:00:00", "2026-10-09T15:00:00");
        addDisb(rA, "2569-11-20", 32000, "ค่าที่พัก", kan); addDisb(rA, "2569-11-28", 18000, "ค่าอาหาร", kan);

        Map<String, Object> dB = projectData("สัมมนาความร่วมมือกับภาคอุตสาหกรรม", "2570-03-05", "2570-03-06", "2570-01-20", List.of("ยุทธศาสตร์ที่ 2 สร้างเครือข่ายอุตสาหกรรม"), kan.get("name"),
            "สร้างความร่วมมือด้านสหกิจศึกษาและการฝึกงาน", "บริษัทพันธมิตรขอให้จัดเวทีพบปะร่วมกับหลักสูตร", 120, "บริษัทพันธมิตรและอาจารย์",
            List.of(item("ค่าเช่าสถานที่", "ค่าใช้สอย", "ค่าเช่า", "", false, List.of(sub("ห้องประชุมโรงแรม", 2, "วัน", 25000, "")), month(4, 50000)),
                    item("ค่าอาหารและอาหารว่าง", "ค่าใช้สอย", "ค่าอาหาร", "", false, List.of(sub("อาหารและอาหารว่าง", 240, "ที่", 145, "120 คน × 2 วัน")), month(5, 34800))));
        backdate(addSeed(kan, se, "project", FISCAL_YEAR, dB, "approved", okSe), "2026-10-12T09:30:00", "2026-10-16T11:00:00");

        if (phum != null && edu != null) {
            Map<String, Object> dC = projectData("อบรมการใช้งานระบบทะเบียนออนไลน์สำหรับนักศึกษาใหม่", "2569-12-01", "2569-12-02", "2569-11-15", List.of("ยุทธศาสตร์ที่ 4 บริหารจัดการองค์กร"), phum.get("name"),
                "นักศึกษาใหม่ลงทะเบียนเรียนออนไลน์ได้ด้วยตนเอง", "พบปัญหาการลงทะเบียนผิดพลาดในภาคการศึกษาที่ผ่านมา", 80, "นักศึกษาชั้นปีที่ 1",
                List.of(item("ค่าตอบแทนวิทยากร", "ค่าตอบแทน", "ค่าตอบแทนวิทยากร", "", false, List.of(sub("วิทยากร", 6, "ชั่วโมง", 1200, "1 คน × 6 ชั่วโมง")), month(2, 7200)),
                        item("ค่าอาหารว่าง", "ค่าใช้สอย", "ค่าอาหารว่าง", "", false, List.of(sub("อาหารว่าง", 320, "ที่", 35, "80 คน × 4 มื้อ")), month(2, 11200))));
            Map<String, Object> rC = backdate(addSeed(phum, edu, "project", FISCAL_YEAR, dC, "approved", new String[][]{{"phum.t", "ยื่นคำขอ", null}, {"wilaiwan.t", "อนุมัติ ส่งงานแผน", null}}), "2026-10-20T10:00:00", "2026-10-22T14:00:00");
            addDisb(rC, "2569-12-05", 18400, "ค่าวิทยากรและอาหารว่าง", phum);
        }
        return true;
    }
    /** The head of section (wilaiwan.t) also heads two more units, each with its own requester and requests. Added once. */
    static boolean addMultiUnitMocks() {
        if (Boolean.TRUE.equals(db.get("multiUnitMocks"))) return false;
        db.put("multiUnitMocks", true);
        List<Object> units = asList(db.get("units")), users = asList(db.get("users"));
        if (units.stream().noneMatch(x -> "stu".equals(asMap(x).get("id")))) units.add(unitDef("stu", "งานพัฒนาคุณภาพนักศึกษา", "department", "หัวหน้างาน", "wilaiwan.t"));
        if (units.stream().noneMatch(x -> "intl".equals(asMap(x).get("id")))) units.add(unitDef("intl", "งานวิเทศสัมพันธ์", "department", "หัวหน้างาน", "wilaiwan.t"));
        if (users.stream().noneMatch(x -> "nida.t".equals(asMap(x).get("id")))) users.add(user("nida.t", "นางสาวนิดา ทดสอบ", "requester", "stu", "ผู้ดูแลหน่วยงาน"));
        if (users.stream().noneMatch(x -> "korn.t".equals(asMap(x).get("id")))) users.add(user("korn.t", "นายกร ทดสอบ", "requester", "intl", "ผู้ดูแลหน่วยงาน"));
        Map<String, Object> stu = unit("stu"), intl = unit("intl"), nida = null, korn = null;
        for (Object o : users) { Map<String, Object> x = asMap(o); if ("nida.t".equals(x.get("id"))) nida = x; if ("korn.t".equals(x.get("id"))) korn = x; }
        String[][] sent = {{"nida.t", "ยื่นคำขอ", null}};

        Map<String, Object> s1 = projectData("ค่ายพัฒนาภาวะผู้นำนักศึกษา", "2570-02-14", "2570-02-15", "2570-01-15", List.of("ยุทธศาสตร์ที่ 1 พัฒนาบัณฑิต"), nida.get("name"),
            "พัฒนาทักษะภาวะผู้นำให้คณะกรรมการสโมสรนักศึกษา", "ต่อเนื่องจากแผนพัฒนานักศึกษาประจำปี", 60, "คณะกรรมการสโมสรนักศึกษา",
            List.of(item("ค่าที่พัก", "ค่าใช้สอย", "ค่าที่พัก", "", false, List.of(sub("ห้องพัก", 30, "ห้อง-คืน", 700, "30 ห้อง × 1 คืน")), month(4, 21000)),
                    item("ค่าอาหาร", "ค่าใช้สอย", "ค่าอาหาร", "", false, List.of(sub("อาหารและอาหารว่าง", 240, "ที่", 100, "60 คน × 4 มื้อ")), month(4, 24000))));
        addSeed(nida, stu, "project", FISCAL_YEAR, s1, "pending", sent);
        Map<String, Object> s2 = projectData("ปฐมนิเทศชมรมนักศึกษา", "2569-11-05", "2569-11-05", "2569-10-20", List.of("ยุทธศาสตร์ที่ 1 พัฒนาบัณฑิต"), nida.get("name"),
            "ชี้แจงระเบียบการจัดกิจกรรมแก่ประธานชมรม", "มีชมรมจัดตั้งใหม่ 5 ชมรม", 40, "ประธานและเหรัญญิกชมรม",
            List.of(item("ค่าอาหารว่าง", "ค่าใช้สอย", "ค่าอาหารว่าง", "", false, List.of(sub("อาหารว่าง", 80, "ที่", 35, "40 คน × 2 มื้อ")), month(1, 2800)),
                    item("ค่าเอกสาร", "ค่าวัสดุ", "ค่าพิมพ์เอกสาร", "", false, List.of(sub("คู่มือชมรม", 40, "เล่ม", 55, "")), month(1, 2200))));
        Map<String, Object> rs2 = backdate(addSeed(nida, stu, "project", FISCAL_YEAR, s2, "approved", new String[][]{{"nida.t", "ยื่นคำขอ", null}, {"wilaiwan.t", "อนุมัติ ส่งงานแผน", null}}), "2026-10-01T09:00:00", "2026-10-03T10:00:00");
        addDisb(rs2, "2569-11-08", 2800, "ค่าอาหารว่าง", nida);

        Map<String, Object> i1 = emptyData("budget", "department");
        Map<String, Object> rowTravel = asMap(asList(asMap(asList(i1.get("cats")).get(0)).get("rows")).get(0));
        rowTravel.put("req", 60000); rowTravel.put("q", new ArrayList<>(List.of(0, 30000, 30000, 0))); rowTravel.put("reason", "เดินทางประชุมเครือข่ายมหาวิทยาลัยต่างประเทศ 2 ครั้ง");
        addSeed(korn, intl, "budget", FISCAL_YEAR, i1, "pending", new String[][]{{"korn.t", "ยื่นคำขอ", null}});
        Map<String, Object> i2 = projectData("ต้อนรับนักศึกษาแลกเปลี่ยนภาคเรียนที่ 2", "2569-12-08", "2569-12-12", "2569-11-25", List.of("ยุทธศาสตร์ที่ 2 สร้างเครือข่ายอุตสาหกรรม"), korn.get("name"),
            "ให้นักศึกษาแลกเปลี่ยนปรับตัวและรู้จักคณะ", "มีนักศึกษาแลกเปลี่ยนจาก 4 มหาวิทยาลัยพันธมิตร", 25, "นักศึกษาแลกเปลี่ยน",
            List.of(item("ค่าอาหาร", "ค่าใช้สอย", "ค่าอาหาร", "", false, List.of(sub("อาหารต้อนรับ", 50, "ที่", 250, "25 คน × 2 มื้อ")), month(2, 12500)),
                    item("ค่าเดินทางทัศนศึกษา", "ค่าใช้สอย", "ค่าเดินทาง", "", false, List.of(sub("รถตู้", 3, "คัน-วัน", 2500, "")), month(2, 7500))));
        Map<String, Object> ri2 = backdate(addSeed(korn, intl, "project", FISCAL_YEAR, i2, "approved", new String[][]{{"korn.t", "ยื่นคำขอ", null}, {"wilaiwan.t", "อนุมัติ ส่งงานแผน", null}}), "2026-10-15T09:00:00", "2026-10-17T13:00:00");
        addDisb(ri2, "2569-12-12", 12500, "ค่าอาหาร", korn);
        return true;
    }

    static void addDisb(Map<String, Object> r, String date, double amount, String note, Map<String, Object> by) {
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("id", UUID.randomUUID().toString().substring(0, 8)); d.put("amount", amount); d.put("date", date); d.put("quarter", quarterOf(date));
        d.put("note", note); d.put("by", by.get("name")); d.put("at", now());
        if (!(r.get("disbursements") instanceof List)) r.put("disbursements", new ArrayList<>());
        asList(r.get("disbursements")).add(d);
    }

    static Map<String, Object> deleteDraft(Map<String, Object> u, Map<String, Object> r) {
        if (!isRequester(u) || !sameUnit(u, r)) throw new ApiError(403, "ไม่มีสิทธิ์ลบคำขอนี้");
        if (!"draft".equals(r.get("status"))) throw new ApiError(409, "ลบได้เฉพาะคำขอที่เป็นฉบับร่างและยังไม่ได้ยื่นคำขอเท่านั้น");
        requests().remove(r);
        save();
        System.out.println("Deleted draft " + r.get("number") + " by " + u.get("id"));
        return Map.of("ok", true, "number", r.get("number"));
    }

    @SuppressWarnings("unchecked")
    static Map<String, Object> copy(Map<String, Object> u, Map<String, Object> src) {
        if (!isRequester(u) || !sameUnit(u, src)) throw new ApiError(403, "สร้างคำขอได้จากคำขอของหน่วยงานเดียวกันเท่านั้น");
        Map<String, Object> data = asMap(parse(toJson(src.get("data")))); // deep copy
        if (data.containsKey("attachments")) data.put("attachments", new ArrayList<>());
        if (data.get("project") instanceof Map) {
            Map<String, Object> p = asMap(data.get("project"));
            p.put("start", ""); p.put("end", ""); p.put("approveBy", ""); p.put("owner", u.get("name"));
        }
        if (data.get("cats") instanceof List) {
            // last year's request becomes this year's starting point: keep items and amounts, reset quarters
            for (Object c : (List<Object>) data.get("cats"))
                for (Object row : (List<Object>) asMap(c).get("rows")) {
                    Map<String, Object> rw = asMap(row);
                    rw.put("q", new ArrayList<>(List.of(0, 0, 0, 0)));
                }
        }
        Map<String, Object> un = unit((String) u.get("unitId"));
        Map<String, Object> r = newRequest(u, un, (String) src.get("formType"), FISCAL_YEAR, data);
        log(r, u, "สร้างฉบับร่างจากคำขอเลขที่ " + src.get("number"), null);
        requests().add(r);
        save();
        return r;
    }

    static void log(Map<String, Object> r, Map<String, Object> u, String action, String note) {
        Map<String, Object> e = new LinkedHashMap<>();
        e.put("at", now()); e.put("userId", u.get("id")); e.put("userName", u.get("name")); e.put("action", action);
        if (note != null) e.put("note", note);
        asList(r.get("log")).add(e);
    }

    // ------------------------------------------------------------------ business rules

    static String titleOf(String formType, Map<String, Object> data, int fy) {
        if (formType.equals("project")) {
            String n = str(asMap(data.get("project")).get("name")).trim();
            return n.isEmpty() ? "(ยังไม่ได้ตั้งชื่อโครงการ)" : n;
        }
        return "คำขอตั้งงบประมาณรายจ่ายจากเงินรายได้ ปี " + fy;
    }

    static double total(String formType, Map<String, Object> data) {
        double t = 0;
        if (formType.equals("project")) {
            for (Object it : asList(data.get("items"))) t += itemTotal(asMap(it));
        } else {
            for (Object c : asList(data.get("cats")))
                for (Object row : asList(asMap(c).get("rows"))) t += num(asMap(row).get("req")).doubleValue();
        }
        return t;
    }

    static double itemTotal(Map<String, Object> it) {
        double t = 0;
        for (Object s : asList(it.get("subs"))) {
            Map<String, Object> sub = asMap(s);
            t += num(sub.get("qty")).doubleValue() * num(sub.get("price")).doubleValue();
        }
        return t;
    }

    static List<String> validate(String formType, Map<String, Object> data) {
        List<String> e = new ArrayList<>();
        if (formType.equals("project")) {
            Map<String, Object> p = asMap(data.get("project"));
            if (str(p.get("name")).isBlank()) e.add("กรุณาระบุชื่อโครงการ");
            if (str(p.get("start")).isBlank() || str(p.get("end")).isBlank()) e.add("กรุณาระบุระยะเวลาโครงการ");
            else if (str(p.get("start")).compareTo(str(p.get("end"))) > 0) e.add("วันเริ่มต้นโครงการต้องไม่เกินวันสิ้นสุดโครงการ");
            if (str(p.get("approveBy")).isBlank()) e.add("กรุณาระบุกำหนดวันพิจารณาอนุมัติ");
            else if (!str(p.get("start")).isBlank() && str(p.get("approveBy")).compareTo(str(p.get("start"))) > 0) e.add("กำหนดวันพิจารณาอนุมัติต้องไม่เกินวันเริ่มต้นโครงการ");
            if (str(p.get("background")).isBlank()) e.add("กรุณาระบุหลักการและเหตุผล");
            if (str(p.get("objective")).isBlank()) e.add("กรุณาระบุวัตถุประสงค์");
            List<Object> items = asList(data.get("items"));
            if (items.isEmpty()) e.add("กรุณาระบุรายการงบประมาณอย่างน้อย 1 รายการ");
            for (Object o : items) {
                Map<String, Object> it = asMap(o);
                String nm = str(it.get("name"));
                if (str(it.get("category")).isBlank()) e.add("รายการ \"" + nm + "\" ยังไม่ได้ระบุหมวดงบประมาณ");
                if ("ค่าครุภัณฑ์".equals(it.get("category")) && str(it.get("equipStatus")).isBlank()) e.add("รายการ \"" + nm + "\" ต้องระบุสถานะครุภัณฑ์");
                if (asList(it.get("subs")).isEmpty()) e.add("รายการ \"" + nm + "\" ยังไม่ได้ระบุรายการย่อย");
                for (Object s : asList(it.get("subs"))) {
                    Map<String, Object> sub = asMap(s);
                    if (num(sub.get("qty")).doubleValue() <= 0) { e.add("รายการ \"" + nm + "\" มีรายการย่อยที่ระบุจำนวนเป็น 0"); break; }
                }
                // each item's monthly plan must add up to that item's own total
                double itemPlan = 0;
                for (Object m : asList(it.get("monthly"))) itemPlan += num(m).doubleValue();
                if (Math.round(itemPlan) != Math.round(itemTotal(it)))
                    e.add("รายการ \"" + nm + "\": แผนการใช้จ่ายรายเดือนรวม " + fmt(itemPlan) + " ไม่เท่ากับวงเงินที่ขอ " + fmt(itemTotal(it)));
            }
        } else {
            double t = 0;
            for (Object c : asList(data.get("cats"))) {
                for (Object row : asList(asMap(c).get("rows"))) {
                    Map<String, Object> rw = asMap(row);
                    double req = num(rw.get("req")).doubleValue();
                    t += req;
                    double q = 0;
                    for (Object x : asList(rw.get("q"))) q += num(x).doubleValue();
                    String nm = str(rw.get("name"));
                    if (Math.round(q) != Math.round(req)) e.add("\"" + nm + "\": ยอดรายไตรมาสรวม " + fmt(q) + " ไม่เท่ากับวงเงินที่ขอตั้ง " + fmt(req));
                    if (req > 0 && str(rw.get("reason")).isBlank()) e.add("\"" + nm + "\": กรุณาระบุเหตุผลประกอบคำขอ");
                }
            }
            if (t <= 0) e.add("กรุณาระบุวงเงินที่ขอตั้งงบประมาณอย่างน้อย 1 รายการ");
        }
        return e;
    }

    @SuppressWarnings("unchecked")
    static String nextNumber(int fy) {
        Map<String, Object> seq = (Map<String, Object>) db.computeIfAbsent("seq", k -> new LinkedHashMap<>());
        int n = num(seq.getOrDefault(String.valueOf(fy), 0)).intValue() + 1;
        seq.put(String.valueOf(fy), n);
        return String.format("BR-%d-%03d", fy, n);
    }

    static String fmt(double v) { return String.format("%,.2f ฿", v); }
    static String now() { return LocalDateTime.now().withNano(0).format(DateTimeFormatter.ISO_LOCAL_DATE_TIME); }

    // ------------------------------------------------------------------ storage & seed

    static void loadOrSeed() throws IOException {
        if (Files.isRegularFile(dbFile)) {
            db = asMap(parse(Files.readString(dbFile, StandardCharsets.UTF_8)));
            boolean m1 = migrateTimes(), m2 = migrateProjectFields(), m3 = addHistoryMocks(), m4 = addSeedSuggestion(), m5 = addTrackingMocks(), m6 = addMultiUnitMocks(), m7 = migrateDisbursements(), m8 = closeOldSamples(), m9 = migrateDisbursements();
            if (m1 || m2 || m3 || m4 || m5 || m6 || m7 || m8 || m9) save();
            System.out.println("Loaded data from " + dbFile);
        } else {
            seed();
            save();
            System.out.println("Created sample data at " + dbFile);
        }
    }


    /** Older data kept a "times" column on sub-items; fold it into qty and keep it readable in "detail". */
    static boolean migrateTimes() {
        boolean changed = false;
        for (Object o : requests()) {
            Map<String, Object> r = asMap(o);
            if (!"project".equals(r.get("formType"))) continue;
            for (Object it : asList(asMap(r.get("data")).get("items")))
                for (Object so : asList(asMap(it).get("subs"))) {
                    Map<String, Object> sub = asMap(so);
                    if (!sub.containsKey("times")) continue;
                    double q = num(sub.get("qty")).doubleValue(), t = num(sub.get("times")).doubleValue();
                    if (t <= 0) t = 1;
                    if (str(sub.get("detail")).isBlank() && t != 1) sub.put("detail", String.format("%,.0f", q) + " " + str(sub.get("unit")) + " × " + String.format("%,.0f", t) + " ครั้ง");
                    sub.put("qty", q * t);
                    sub.remove("times");
                    changed = true;
                }
            r.put("total", total("project", asMap(r.get("data"))));
        }
        return changed;
    }


    /** Older data: one "alignment" string and a "justification" field; now a list of strategies and a "background" field. */
    static boolean migrateProjectFields() {
        boolean changed = false;
        for (Object o : requests()) {
            Map<String, Object> r = asMap(o);
            if (!"project".equals(r.get("formType"))) continue;
            Map<String, Object> p = asMap(asMap(r.get("data")).get("project"));
            if (!(p.get("alignments") instanceof List)) { String a = str(p.remove("alignment")); p.put("alignments", new ArrayList<>(List.of(a))); changed = true; }
            if (p.containsKey("justification")) { Object j = p.remove("justification"); if (str(p.get("background")).isBlank()) p.put("background", j); changed = true; }
            if (!p.containsKey("approveBy")) { p.put("approveBy", ""); changed = true; }
        }
        return changed;
    }

    static void save() {
        try {
            Files.createDirectories(dbFile.getParent());
            Files.writeString(dbFile, toJson(db), StandardCharsets.UTF_8);
        } catch (IOException e) { throw new RuntimeException(e); }
    }

    static Map<String, Object> user(String id, String name, String role, String unitId, String title) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", id); m.put("name", name); m.put("role", role); m.put("unitId", unitId); m.put("title", title);
        m.put("email", id + "@cmu.ac.th");
        return m;
    }

    static Map<String, Object> unitDef(String id, String name, String type, String approverTitle, String approverId) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", id); m.put("name", name); m.put("type", type); m.put("approverTitle", approverTitle); m.put("approverId", approverId);
        return m;
    }

    static void seed() {
        db = new LinkedHashMap<>();
        db.put("users", new ArrayList<>(List.of(
            user("kanthida.t", "นางสาวกานต์ธิดา ทดสอบ", "requester", "se", "ผู้ดูแลหลักสูตร"),
            user("thanakorn.t", "ผศ.ดร.ธนากร ทดสอบ", "approver", "se", "ประธานหลักสูตร"),
            user("phum.t", "นายภูมิ ทดสอบ", "requester", "edu", "ผู้ดูแลหน่วยงาน"),
            user("wilaiwan.t", "นางวิไลวรรณ ทดสอบ", "approver", "edu", "หัวหน้างาน")
        )));
        db.put("units", new ArrayList<>(List.of(
            unitDef("se", "หลักสูตรวิศวกรรมซอฟต์แวร์ (SE)", "curriculum", "ประธานหลักสูตร", "thanakorn.t"),
            unitDef("edu", "งานบริการการศึกษา", "department", "หัวหน้างาน", "wilaiwan.t")
        )));
        db.put("seq", new LinkedHashMap<>());
        db.put("requests", new ArrayList<>());

        Map<String, Object> se = unit("se"), edu = unit("edu");
        Map<String, Object> kan = asMap(asList(db.get("users")).get(0)), thana = asMap(asList(db.get("users")).get(1));
        Map<String, Object> phum = asMap(asList(db.get("users")).get(2)), wilai = asMap(asList(db.get("users")).get(3));

        // last year's approved project (source for "copy from previous request")
        Map<String, Object> d1 = projectData("โครงการศึกษาดูงานนักศึกษา SE ปี 2569", "2569-01-15", "2569-01-17", "2569-01-05", List.of("ยุทธศาสตร์ที่ 1 พัฒนาบัณฑิต", "ยุทธศาสตร์ที่ 2 สร้างเครือข่ายอุตสาหกรรม"), kan.get("name"),
            "ให้นักศึกษาเห็นการทำงานจริงในบริษัทซอฟต์แวร์", "ต่อยอดการเรียนรายวิชาวิศวกรรมซอฟต์แวร์", 45, "นักศึกษาชั้นปีที่ 3",
            List.of(item("ค่าเช่ารถตู้", "ค่าใช้สอย", "ค่าเดินทาง", "", false, List.of(sub("ค่าเช่ารถตู้", 9, "คัน-วัน", 2500, "3 คัน × 3 วัน")), month(4, 22500)),
                    item("ค่าอาหารผู้เข้าร่วม", "ค่าใช้สอย", "ค่าอาหาร", "", false, List.of(sub("อาหารกลางวัน", 150, "ที่", 120, "50 คน × 3 วัน")), month(4, 18000))));
        backdate(addSeed(kan, se, "project", 2569, d1, "approved", new String[][]{{"kanthida.t", "ยื่นคำขอ", null}, {"thanakorn.t", "อนุมัติ ส่งงานแผน", "อนุมัติตามที่เสนอ"}}), "2025-11-03T09:20:00", "2025-11-07T14:05:00");

        // returned project
        Map<String, Object> d2 = projectData("อบรมเชิงปฏิบัติการ UX สำหรับนักศึกษาปี 1", "2570-01-10", "2570-01-11", "2569-12-30", List.of("ยุทธศาสตร์ที่ 1 พัฒนาบัณฑิต"), kan.get("name"),
            "พัฒนาทักษะการออกแบบประสบการณ์ผู้ใช้", "ใช้จัดอบรมให้นักศึกษาปี 1 ก่อนเรียนวิชา UX", 50, "นักศึกษาชั้นปีที่ 1",
            List.of(item("ค่าอาหารผู้เข้าร่วม", "ค่าใช้สอย", "ค่าอาหาร", "", false, List.of(sub("อาหารกลางวัน", 100, "ที่", 80, "50 คน × 2 วัน"), sub("อาหารว่าง", 200, "ที่", 35, "50 คน × 4 มื้อ")), month(4, 15000)),
                    item("ค่าตอบแทนวิทยากร", "ค่าตอบแทน", "ค่าตอบแทนวิทยากร", "", false, List.of(sub("วิทยากร", 12, "ชั่วโมง", 600, "2 คน × 6 ชั่วโมง")), month(4, 7200)),
                    item("ค่าพิมพ์เอกสาร", "ค่าวัสดุ", "ค่าพิมพ์เอกสาร", "", false, List.of(sub("เอกสารประกอบ", 100, "ชุด", 18, "")), month(4, 1800))));
        Map<String, Object> r2 = addSeed(kan, se, "project", 2570, d2, "returned", new String[][]{{"kanthida.t", "ยื่นคำขอ", null}, {"thanakorn.t", "ตีกลับ", "กรุณาระบุชื่อวิทยากรและหัวข้อที่สอน"}});
        Map<String, Object> lr = new LinkedHashMap<>(); lr.put("reason", "กรุณาระบุชื่อวิทยากรและหัวข้อที่สอน"); lr.put("by", thana.get("name")); lr.put("at", now());
        lr.put("suggestion", seedSuggestion(d2));
        r2.put("lastReturn", lr); r2.put("holder", kan.get("name"));

        // pending project waiting for the curriculum chair
        Map<String, Object> d3 = projectData("SE Show Pro 2570", "2570-03-20", "2570-03-20", "2569-12-25", List.of("ยุทธศาสตร์ที่ 2 สร้างเครือข่ายอุตสาหกรรม"), kan.get("name"),
            "จัดแสดงผลงานโปรเจกต์นักศึกษาให้ภาคอุตสาหกรรม", "เป็นกิจกรรมประจำปีของหลักสูตร มีบริษัทเข้าร่วมกว่า 20 แห่ง", 150, "นักศึกษาและบริษัทพันธมิตร",
            List.of(item("ค่าอาหารว่างผู้เข้าร่วม", "ค่าใช้สอย", "ค่าอาหารว่าง", "", false, List.of(sub("อาหารว่าง", 300, "ที่", 40, "150 คน × 2 มื้อ")), month(6, 12000)),
                    item("ค่าวัสดุตกแต่งบูธ", "ค่าวัสดุ", "วัสดุสำนักงาน", "", false, List.of(sub("ป้ายและวัสดุ", 1, "ชุด", 8500, "")), month(5, 8500)),
                    item("โปรเจกเตอร์ห้องจัดงาน", "ค่าครุภัณฑ์", "ครุภัณฑ์โสตทัศนูปกรณ์", "ทดแทนของเดิมที่ชำรุด", true, List.of(sub("โปรเจกเตอร์", 1, "เครื่อง", 28000, "")), month(5, 28000))));
        asMap(asList(d3.get("items")).get(2)).put("equipReason", "เครื่องเดิมซื้อปี 2562 เปิดไม่ติด");
        addSeed(kan, se, "project", 2570, d3, "pending", new String[][]{{"kanthida.t", "ยื่นคำขอ", null}});

        // curriculum budget request draft
        Map<String, Object> d4 = emptyData("budget", "curriculum");
        Map<String, Object> rowTour = asMap(asList(asMap(asList(d4.get("cats")).get(1)).get("rows")).get(0));
        rowTour.put("req", 100000); rowTour.put("q", new ArrayList<>(List.of(0, 60000, 40000, 0))); rowTour.put("reason", "อาจารย์ต่อนักศึกษา 10:1 อาจารย์ 8,000 บาท/คน");
        addSeed(kan, se, "budget", 2570, d4, "draft", new String[][]{});

        addHistoryMocks();
        addTrackingMocks();
        addMultiUnitMocks();
        closeOldSamples();
        migrateDisbursements();

        // department budget request waiting for the head of section
        Map<String, Object> d5 = emptyData("budget", "department");
        Map<String, Object> rowMeet = asMap(asList(asMap(asList(d5.get("cats")).get(0)).get("rows")).get(1));
        rowMeet.put("req", 25000); rowMeet.put("q", new ArrayList<>(List.of(6250, 6250, 6250, 6250))); rowMeet.put("reason", "ประชุมประจำเดือน 12 ครั้ง");
        Map<String, Object> rowLic = asMap(asList(asMap(asList(d5.get("cats")).get(2)).get("rows")).get(0));
        rowLic.put("req", 48000); rowLic.put("q", new ArrayList<>(List.of(48000, 0, 0, 0))); rowLic.put("reason", "ต่ออายุ license ระบบลงทะเบียนรายปี");
        addSeed(phum, edu, "budget", 2570, d5, "pending", new String[][]{{"phum.t", "ยื่นคำขอ", null}});

        // department project draft
        Map<String, Object> d6 = projectData("ปรับปรุงขั้นตอนบริการนักศึกษาออนไลน์", "", "", "", List.of(), phum.get("name"), "", "", 0, "",
            List.of(item("ค่าตอบแทนวิทยากร", "ค่าตอบแทน", "ค่าตอบแทนวิทยากร", "", false, List.of(sub("วิทยากรอบรมระบบ", 3, "ชั่วโมง", 1200, "1 คน × 3 ชั่วโมง")), month(3, 0))));
        addSeed(phum, edu, "project", 2570, d6, "draft", new String[][]{});
    }

    /** Example trial copy for the seeded returned request: fewer snack rounds, speaker names, plus notes. */
    static Map<String, Object> seedSuggestion(Map<String, Object> original) {
        Map<String, Object> data = asMap(parse(toJson(original)));
        Map<String, Object> it0 = asMap(asList(data.get("items")).get(0)), it1 = asMap(asList(data.get("items")).get(1));
        Map<String, Object> snack = asMap(asList(it0.get("subs")).get(1)), speaker = asMap(asList(it1.get("subs")).get(0));
        Object oldQty = snack.get("qty"), oldDetail = speaker.get("detail");
        snack.put("qty", 100); snack.put("detail", "50 คน × 2 มื้อ");
        speaker.put("detail", "อ.สมชาย (UX Research) และ อ.วิภา (Prototyping) · 2 คน × 6 ชั่วโมง");
        List<Object> changes = new ArrayList<>();
        changes.add(change("items.0.subs.1.qty", "ค่าอาหารผู้เข้าร่วม › อาหารว่าง · จำนวน", oldQty, 100, "qty"));
        changes.add(change("items.0.subs.1.detail", "ค่าอาหารผู้เข้าร่วม › อาหารว่าง · รายละเอียด", "50 คน × 4 มื้อ", "50 คน × 2 มื้อ", "text"));
        changes.add(change("items.1.subs.0.detail", "ค่าตอบแทนวิทยากร › วิทยากร · รายละเอียด", oldDetail, speaker.get("detail"), "text"));
        Map<String, Object> notes = new LinkedHashMap<>();
        notes.put("items.0.subs.1", "อาหารว่างวันละ 1 มื้อก็พอ ลดเหลือ 2 มื้อตลอดงาน");
        notes.put("items.1", "ระบุชื่อวิทยากรและหัวข้อที่สอนในช่องรายละเอียด");
        notes.put("plan.0", "ยอดรายการนี้ลดลง อย่าลืมปรับแผนรายเดือนให้เท่ากับยอดใหม่");
        Map<String, Object> sg = new LinkedHashMap<>();
        sg.put("data", data); sg.put("changes", changes); sg.put("notes", notes); sg.put("round", 1);
        return sg;
    }
    static Map<String, Object> change(String path, String label, Object from, Object to, String kind) {
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("path", path); c.put("label", label); c.put("from", from); c.put("to", to); c.put("kind", kind);
        return c;
    }
    /** Give the seeded returned request an example trial copy if it was created before this feature. */
    static boolean addSeedSuggestion() {
        boolean changed = false;
        for (Object o : requests()) {
            Map<String, Object> r = asMap(o);
            if (!"returned".equals(r.get("status")) || !(r.get("lastReturn") instanceof Map)) continue;
            Map<String, Object> lr = asMap(r.get("lastReturn"));
            if (lr.get("suggestion") != null || !"กรุณาระบุชื่อวิทยากรและหัวข้อที่สอน".equals(lr.get("reason"))) continue;
            List<Object> items = asList(asMap(r.get("data")).get("items"));
            if (items.size() < 2 || asList(asMap(items.get(0)).get("subs")).size() < 2) continue;
            lr.put("suggestion", seedSuggestion(asMap(r.get("data"))));
            changed = true;
        }
        return changed;
    }

    /** Mock requests of earlier fiscal years for the history page. Added once, also into existing data. */
    static boolean addHistoryMocks() {
        if (Boolean.TRUE.equals(db.get("historyMocks"))) return false;
        db.put("historyMocks", true);
        Map<String, Object> se = unit("se"), edu = unit("edu");
        Map<String, Object> kan = null, phum = null;
        for (Object o : asList(db.get("users"))) { Map<String, Object> u = asMap(o); if ("kanthida.t".equals(u.get("id"))) kan = u; if ("phum.t".equals(u.get("id"))) phum = u; }
        if (kan == null || se == null) return true;

        // FY2568 project: last-but-one year's showcase event
        Map<String, Object> p68 = projectData("SE Show Pro 2568", "2568-03-14", "2568-03-15", "2568-02-28", List.of("ยุทธศาสตร์ที่ 1 พัฒนาบัณฑิต", "ยุทธศาสตร์ที่ 2 สร้างเครือข่ายอุตสาหกรรม"), kan.get("name"),
            "นักศึกษาปี 4 นำเสนอโปรเจคจบต่อบริษัทพันธมิตรและได้รับข้อเสนอแนะ", "เป็นงานแสดงผลงานโปรเจคจบประจำปีของหลักสูตร จัดต่อเนื่องเป็นปีที่ 5", 120, "นักศึกษาปี 4 และบริษัทพันธมิตร",
            List.of(item("ค่าเช่าสถานที่และอุปกรณ์", "ค่าใช้สอย", "ค่าเช่า", "", false, List.of(sub("เช่าบูธนิทรรศการ", 20, "บูธ", 800, "20 กลุ่มโปรเจค"), sub("เครื่องเสียงและไมค์", 2, "วัน", 3500, "")), month(5, 23000)),
                    item("ค่าอาหารและอาหารว่าง", "ค่าใช้สอย", "ค่าอาหาร", "", false, List.of(sub("อาหารกลางวัน", 240, "ที่", 90, "120 คน × 2 วัน"), sub("อาหารว่าง", 480, "ที่", 30, "120 คน × 4 มื้อ")), month(5, 36000)),
                    item("ค่าวัสดุประชาสัมพันธ์", "ค่าวัสดุ", "วัสดุสำนักงาน", "", false, List.of(sub("โปสเตอร์โปรเจค", 20, "แผ่น", 250, "ไวนิล A1")), month(4, 5000))));
        backdate(addSeed(kan, se, "project", 2568, p68, "approved", new String[][]{{"kanthida.t", "ยื่นคำขอ", null}, {"thanakorn.t", "อนุมัติ ส่งงานแผน", "อนุมัติ ให้สรุปผลหลังจัดงาน"}}), "2024-12-02T10:15:00", "2024-12-06T16:40:00");

        // FY2569 budget request (curriculum template)
        Map<String, Object> dh = emptyData("budget", "curriculum");
        Map<String, Object> sp = asMap(asList(asMap(asList(dh.get("cats")).get(0)).get("rows")).get(0));
        sp.put("req", 42000); sp.put("q", new ArrayList<>(List.of(21000, 21000, 0, 0))); sp.put("reason", "อาจารย์พิเศษ 3 รายวิชา");
        Map<String, Object> tour = asMap(asList(asMap(asList(dh.get("cats")).get(1)).get("rows")).get(0));
        tour.put("req", 90000); tour.put("q", new ArrayList<>(List.of(0, 50000, 40000, 0))); tour.put("reason", "ศึกษาดูงานบริษัทซอฟต์แวร์ นักศึกษาปี 3");
        backdate(addSeed(kan, se, "budget", 2569, dh, "approved", new String[][]{{"kanthida.t", "ยื่นคำขอ", null}, {"thanakorn.t", "อนุมัติ ส่งงานแผน", null}}), "2025-08-18T11:00:00", "2025-08-22T09:30:00");

        if (phum != null && edu != null) {
            Map<String, Object> dEduOld = projectData("อบรมการใช้ระบบลงทะเบียนสำหรับบุคลากร", "2569-03-02", "2569-03-02", "2569-02-20", List.of("ยุทธศาสตร์ที่ 4 บริหารจัดการองค์กร"), phum.get("name"),
                "บุคลากรใช้ระบบลงทะเบียนใหม่ได้ถูกต้อง", "ระบบลงทะเบียนเปลี่ยนเวอร์ชันในปีการศึกษา 2569", 30, "บุคลากรงานบริการการศึกษา",
                List.of(item("ค่าตอบแทนวิทยากร", "ค่าตอบแทน", "ค่าตอบแทนวิทยากร", "", false, List.of(sub("วิทยากร", 3, "ชั่วโมง", 1200, "1 คน × 3 ชั่วโมง")), month(5, 3600)),
                        item("ค่าอาหารว่าง", "ค่าใช้สอย", "ค่าอาหารว่าง", "", false, List.of(sub("อาหารว่าง", 60, "ที่", 35, "30 คน × 2 มื้อ")), month(5, 2100))));
            backdate(addSeed(phum, edu, "project", 2569, dEduOld, "approved", new String[][]{{"phum.t", "ยื่นคำขอ", null}, {"wilaiwan.t", "อนุมัติ ส่งงานแผน", "อนุมัติ"}}), "2026-01-12T13:00:00", "2026-01-14T10:20:00");
        }
        return true;
    }

    /** Give a seeded request realistic past timestamps: created/submitted at one time, decided at another. */
    static Map<String, Object> backdate(Map<String, Object> r, String created, String decided) {
        r.put("createdAt", created); r.put("submittedAt", created); r.put("updatedAt", decided);
        List<Object> lg = asList(r.get("log"));
        for (int i = 0; i < lg.size(); i++) asMap(lg.get(i)).put("at", i == lg.size() - 1 && lg.size() > 2 ? decided : created);
        return r;
    }

    static Map<String, Object> addSeed(Map<String, Object> creator, Map<String, Object> un, String formType, int fy, Map<String, Object> data, String status, String[][] logs) {
        Map<String, Object> r = newRequest(creator, un, formType, fy, data);
        log(r, creator, "สร้างฉบับร่าง", null);
        for (String[] l : logs) {
            Map<String, Object> u = null;
            for (Object o : asList(db.get("users"))) if (l[0].equals(asMap(o).get("id"))) u = asMap(o);
            log(r, u, l[1], l[2]);
        }
        r.put("status", status);
        if (!status.equals("draft")) { r.put("submittedAt", now()); r.put("round", 1); }
        r.put("holder", status.equals("pending") ? un.get("approverTitle") : status.equals("approved") ? "งานแผน" : creator.get("name"));
        requests().add(r);
        return r;
    }

    static Map<String, Object> projectData(String name, String start, String end, String approveBy, List<String> aligns, Object owner, String obj, String background, int participants, String target, List<Object> items) {
        Map<String, Object> p = new LinkedHashMap<>();
        p.put("name", name); p.put("start", start); p.put("end", end); p.put("approveBy", approveBy);
        p.put("alignments", new ArrayList<>(aligns.isEmpty() ? List.of("") : aligns)); p.put("owner", owner);
        p.put("background", background); p.put("objective", obj); p.put("participants", participants); p.put("target", target);
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("project", p); d.put("items", new ArrayList<>(items)); d.put("attachments", new ArrayList<>());
        return d;
    }

    static Map<String, Object> item(String name, String category, String sub, String equipStatus, boolean procurement, List<Object> subs, List<Object> monthly) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", name); m.put("category", category); m.put("sub", sub); m.put("equipStatus", equipStatus); m.put("equipReason", "");
        m.put("procurement", procurement); m.put("subs", new ArrayList<>(subs)); m.put("monthly", new ArrayList<>(monthly));
        return m;
    }

    static Map<String, Object> sub(String name, double qty, String unit, double price, String detail) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", name); m.put("qty", qty); m.put("unit", unit); m.put("price", price); m.put("detail", detail);
        return m;
    }

    /** 12 months Oct..Sep with the whole amount in one month (index 0 = ต.ค.). */
    static List<Object> month(int index, double amount) {
        List<Object> m = new ArrayList<>();
        for (int i = 0; i < 12; i++) m.add(i == index ? amount : 0);
        return m;
    }

    // ------------------------------------------------------------------ http helpers

    static Map<String, Object> body(HttpExchange ex) throws IOException {
        try (InputStream in = ex.getRequestBody()) {
            String s = new String(in.readAllBytes(), StandardCharsets.UTF_8).trim();
            if (s.isEmpty()) return new LinkedHashMap<>();
            Object o = parse(s);
            if (!(o instanceof Map)) throw new ApiError(400, "รูปแบบข้อมูลไม่ถูกต้อง");
            return asMap(o);
        }
    }

    static void sendJson(HttpExchange ex, int status, Object o) throws IOException {
        send(ex, status, "application/json; charset=utf-8", toJson(o).getBytes(StandardCharsets.UTF_8));
    }

    static void send(HttpExchange ex, int status, String type, byte[] bytes) throws IOException {
        ex.getResponseHeaders().set("Content-Type", type);
        ex.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = ex.getResponseBody()) { os.write(bytes); }
    }

    // ------------------------------------------------------------------ tiny JSON

    @SuppressWarnings("unchecked") static Map<String, Object> asMap(Object o) { return o instanceof Map ? (Map<String, Object>) o : new LinkedHashMap<>(); }
    @SuppressWarnings("unchecked") static List<Object> asList(Object o) { return o instanceof List ? (List<Object>) o : new ArrayList<>(); }
    static String str(Object o) { return o == null ? "" : String.valueOf(o); }
    static Number num(Object o) {
        if (o instanceof Number) return (Number) o;
        try { return o == null || str(o).isBlank() ? 0 : Double.parseDouble(str(o).replace(",", "")); } catch (NumberFormatException e) { return 0; }
    }

    static String toJson(Object o) { StringBuilder sb = new StringBuilder(); writeJson(sb, o); return sb.toString(); }

    static void writeJson(StringBuilder sb, Object o) {
        if (o == null) sb.append("null");
        else if (o instanceof String) quote(sb, (String) o);
        else if (o instanceof Boolean) sb.append(o);
        else if (o instanceof Number) {
            double d = ((Number) o).doubleValue();
            if (d == Math.rint(d) && Math.abs(d) < 1e15) sb.append((long) d); else sb.append(d);
        } else if (o instanceof Map) {
            sb.append('{'); boolean first = true;
            for (Map.Entry<?, ?> e : ((Map<?, ?>) o).entrySet()) {
                if (!first) sb.append(','); first = false;
                quote(sb, String.valueOf(e.getKey())); sb.append(':'); writeJson(sb, e.getValue());
            }
            sb.append('}');
        } else if (o instanceof Collection) {
            sb.append('['); boolean first = true;
            for (Object x : (Collection<?>) o) { if (!first) sb.append(','); first = false; writeJson(sb, x); }
            sb.append(']');
        } else quote(sb, String.valueOf(o));
    }

    static void quote(StringBuilder sb, String s) {
        sb.append('"');
        for (char c : s.toCharArray()) {
            switch (c) {
                case '"': sb.append("\\\""); break;
                case '\\': sb.append("\\\\"); break;
                case '\n': sb.append("\\n"); break;
                case '\r': sb.append("\\r"); break;
                case '\t': sb.append("\\t"); break;
                default: if (c < 0x20) sb.append(String.format("\\u%04x", (int) c)); else sb.append(c);
            }
        }
        sb.append('"');
    }

    static Object parse(String s) { int[] i = {0}; Object o = parseValue(s, i); return o; }

    static void ws(String s, int[] i) { while (i[0] < s.length() && Character.isWhitespace(s.charAt(i[0]))) i[0]++; }

    static Object parseValue(String s, int[] i) {
        ws(s, i);
        if (i[0] >= s.length()) throw new ApiError(400, "JSON ไม่สมบูรณ์");
        char c = s.charAt(i[0]);
        if (c == '{') {
            i[0]++; Map<String, Object> m = new LinkedHashMap<>(); ws(s, i);
            if (s.charAt(i[0]) == '}') { i[0]++; return m; }
            while (true) {
                ws(s, i); String k = parseString(s, i); ws(s, i);
                if (s.charAt(i[0]) != ':') throw new ApiError(400, "JSON ไม่ถูกต้อง"); i[0]++;
                m.put(k, parseValue(s, i)); ws(s, i);
                char d = s.charAt(i[0]++);
                if (d == '}') return m;
                if (d != ',') throw new ApiError(400, "JSON ไม่ถูกต้อง");
            }
        }
        if (c == '[') {
            i[0]++; List<Object> l = new ArrayList<>(); ws(s, i);
            if (s.charAt(i[0]) == ']') { i[0]++; return l; }
            while (true) {
                l.add(parseValue(s, i)); ws(s, i);
                char d = s.charAt(i[0]++);
                if (d == ']') return l;
                if (d != ',') throw new ApiError(400, "JSON ไม่ถูกต้อง");
            }
        }
        if (c == '"') return parseString(s, i);
        if (s.startsWith("true", i[0])) { i[0] += 4; return true; }
        if (s.startsWith("false", i[0])) { i[0] += 5; return false; }
        if (s.startsWith("null", i[0])) { i[0] += 4; return null; }
        int st = i[0];
        while (i[0] < s.length() && "+-0123456789.eE".indexOf(s.charAt(i[0])) >= 0) i[0]++;
        if (st == i[0]) throw new ApiError(400, "JSON ไม่ถูกต้อง");
        return Double.parseDouble(s.substring(st, i[0]));
    }

    static String parseString(String s, int[] i) {
        if (s.charAt(i[0]) != '"') throw new ApiError(400, "JSON ไม่ถูกต้อง");
        i[0]++; StringBuilder sb = new StringBuilder();
        while (true) {
            char c = s.charAt(i[0]++);
            if (c == '"') return sb.toString();
            if (c == '\\') {
                char e = s.charAt(i[0]++);
                switch (e) {
                    case 'n': sb.append('\n'); break;
                    case 'r': sb.append('\r'); break;
                    case 't': sb.append('\t'); break;
                    case 'b': sb.append('\b'); break;
                    case 'f': sb.append('\f'); break;
                    case 'u': sb.append((char) Integer.parseInt(s.substring(i[0], i[0] + 4), 16)); i[0] += 4; break;
                    default: sb.append(e);
                }
            } else sb.append(c);
        }
    }
}

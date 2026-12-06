import {service} from "../lib/storage.js";
import {endpoint} from "../lib/http.js";
export default endpoint(body=>service.access(body.token,body.action));

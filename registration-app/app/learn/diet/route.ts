import {studentPlannerShell} from '../../../lib/student-planner-document';

export function GET(){
 return studentPlannerShell(new Headers({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}));
}

package com.bhejafry.catalog

enum Skill {
    ATTENTION('Attention'),
    WORKING_MEMORY('Working Memory'),
    SPEED('Processing Speed'),
    FLEXIBILITY('Mental Flexibility'),
    PROBLEM_SOLVING('Planning & Problem Solving'),
    VERBAL('Verbal')

    final String label
    Skill(String label) { this.label = label }
}

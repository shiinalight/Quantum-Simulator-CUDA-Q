-- Self-checking testbench: runs the circuits in vectors.txt and compares
-- every amplitude with the CUDA-Q result.
library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;
use std.textio.all;

entity tb_qsim3 is
end entity;

architecture sim of tb_qsim3 is
  constant TOLERANCE : integer := 16;            -- 16 / 16384 = 0.001

  signal clk     : std_logic := '0';
  signal rst     : std_logic := '1';
  signal start   : std_logic := '0';
  signal gate    : std_logic_vector(1 downto 0) := "00";
  signal target  : unsigned(1 downto 0) := "00";
  signal control : unsigned(1 downto 0) := "00";
  signal busy    : std_logic;
  signal rd_addr : unsigned(2 downto 0) := "000";
  signal rd_amp  : signed(15 downto 0);
  signal finished : boolean := false;
begin
  clk <= not clk after 5 ns when not finished else '0';

  dut : entity work.qsim3
    port map (clk, rst, start, gate, target, control, busy, rd_addr, rd_amp);

  process
    file vectors : text open read_mode is "vectors.txt";
    variable l         : line;
    variable kind      : character;
    variable g, t, c   : integer;
    variable want, got : integer;
    variable cycles    : integer;
    variable circuits, gates, failures, worst : integer := 0;
  begin
    while not endfile(vectors) loop
      readline(vectors, l);
      read(l, kind);
      if kind = 'R' then
        rst <= '1';
        wait until falling_edge(clk);
        rst <= '0';
      elsif kind = 'G' then
        read(l, g); read(l, t); read(l, c);
        gate    <= std_logic_vector(to_unsigned(g, 2));
        target  <= to_unsigned(t, 2);
        control <= to_unsigned(c, 2);
        start   <= '1';
        wait until falling_edge(clk);
        start   <= '0';
        cycles  := 0;
        while busy = '1' loop
          cycles := cycles + 1;
          wait until falling_edge(clk);
        end loop;
        if cycles /= 4 then
          failures := failures + 1;
          report "a gate took " & integer'image(cycles) & " clocks, expected 4" severity error;
        end if;
        gates := gates + 1;
      else
        for i in 0 to 7 loop
          read(l, want);
          rd_addr <= to_unsigned(i, 3);
          wait for 1 ns;
          got := to_integer(rd_amp);
          if circuits = 0 then
            report "GHZ amplitude " & integer'image(i) & ": " & integer'image(got);
          end if;
          if abs(got - want) > worst then
            worst := abs(got - want);
          end if;
          if abs(got - want) > TOLERANCE then
            failures := failures + 1;
            report "circuit " & integer'image(circuits) & ", amplitude " & integer'image(i) &
                   ": got " & integer'image(got) & ", expected " & integer'image(want) severity error;
          end if;
        end loop;
        wait until falling_edge(clk);
        circuits := circuits + 1;
      end if;
    end loop;

    report integer'image(circuits) & " circuits, " & integer'image(gates) &
           " gates, largest difference " & integer'image(worst) & " / 16384";
    if failures = 0 and circuits > 0 then
      report "PASS";
    else
      report "FAIL: " & integer'image(failures) & " errors" severity error;
    end if;
    finished <= true;
    wait;
  end process;
end architecture;
